"""Phase 2 persistence, auth, synchronization and moderation regressions."""
import tempfile
import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database.connection import Base, get_db
from app.database.models import audit, community, complaint, diagnosis, network_test, report, user  # noqa: F401
from app.database.models.user import User
from app.database.models.network_test import NetworkTest, TestSource
from app.database.models.audit import AuditLog
from app.main import app

API = "/api/v1"


class Phase2BackendTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.engine = create_engine(f"sqlite:///{self.tmp.name}/phase2.db", connect_args={"check_same_thread": False})
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)

        def isolated():
            with self.Session() as db:
                yield db

        app.dependency_overrides[get_db] = isolated
        self.client = TestClient(app)

    def tearDown(self):
        self.client.close()
        app.dependency_overrides.pop(get_db, None)
        self.engine.dispose()
        self.tmp.cleanup()

    def register(self, email, admin=False):
        body = self.client.post(f"{API}/auth/register", json={
            "email": email, "full_name": "Phase 2", "password": "safe-password-123"}).json()
        if admin:
            with self.Session() as db:
                db.get(User, body["user"]["id"]).role = "admin"
                db.commit()
        return body["user"]["id"], {"Authorization": f"Bearer {body['access_token']}"}

    def test_history_analytics_exclude_demo_and_are_private(self):
        uid, owner = self.register("owner2@example.com")
        _, stranger = self.register("stranger2@example.com")
        measurement = {"download_mbps": 2, "upload_mbps": 1, "ping_ms": 180, "jitter_ms": 40}
        rows = [self.client.post(f"{API}/network-tests", headers=owner, json=measurement).json() for _ in range(2)]
        with self.Session() as db:
            db.add(NetworkTest(user_id=uid, source=TestSource.DEMO, **measurement))
            db.commit()
        self.assertEqual(self.client.get(f"{API}/analytics/history").status_code, 401)
        self.assertEqual(self.client.get(f"{API}/analytics/history?limit=0", headers=owner).status_code, 422)
        history = self.client.get(f"{API}/analytics/history?limit=1&offset=1", headers=owner).json()
        self.assertEqual((history["total"], len(history["items"]), history["data_source"]), (2, 1, "real"))
        self.assertIn(history["items"][0]["id"], [r["id"] for r in rows])
        self.assertEqual(self.client.get(f"{API}/analytics/history", headers=stranger).json()["total"], 0)
        self.assertEqual(self.client.get(f"{API}/analytics/summary", headers=owner).json()["total_tests"], 2)
        self.assertEqual(sum(day["test_count"] for day in self.client.get(f"{API}/analytics/trends", headers=owner).json()["trends"]), 2)

    def test_diagnosis_report_contract_and_ownership(self):
        _, owner = self.register("diagnose2@example.com")
        _, stranger = self.register("other2@example.com")
        test = self.client.post(f"{API}/network-tests", headers=owner, json={
            "download_mbps": 2, "upload_mbps": 1, "ping_ms": 180, "jitter_ms": 40}).json()
        generated = self.client.post(f"{API}/reports/generate", headers=owner, json={"network_test_id": test["id"]})
        self.assertEqual(generated.status_code, 200, generated.text)
        report_body = generated.json()
        self.assertEqual(report_body["network_test_id"], test["id"])
        self.assertEqual(report_body["diagnosis_id"], report_body["diagnosis"]["id"])
        self.assertEqual(report_body["diagnosis"]["network_test_id"], test["id"])
        self.assertEqual(report_body["diagnosis"]["source"], "real")
        self.assertIn("low_download", report_body["diagnosis"]["all_conditions"])
        self.assertIn("high_latency", report_body["diagnosis"]["all_conditions"])
        self.assertEqual(self.client.get(f"{API}/diagnosis/{report_body['diagnosis_id']}", headers=owner).json(), report_body["diagnosis"])
        self.assertEqual(self.client.get(f"{API}/reports/{report_body['id']}", headers=owner).json(), report_body)
        self.assertEqual(self.client.get(f"{API}/reports/{report_body['id']}", headers=stranger).status_code, 403)
        self.assertEqual(self.client.post(f"{API}/reports/generate", headers=stranger, json={"network_test_id": test["id"]}).status_code, 404)
        self.assertEqual(self.client.post(f"{API}/reports/generate", headers=owner, json={"source": "demo"}).status_code, 422)

    def test_case_queue_privacy_validation_and_notes(self):
        _, owner = self.register("queueowner@example.com")
        _, other = self.register("queueother@example.com")
        _, admin = self.register("queueadmin@example.com", admin=True)
        url = f"{API}/support/complaint"
        self.assertEqual(self.client.post(url, headers=owner, json={"issue_description": "   "}).status_code, 422)
        self.assertEqual(self.client.get(f"{API}/support/complaints").status_code, 401)
        created = self.client.post(url, headers=owner, json={"issue_description": "  Router drops  "})
        self.assertEqual(created.status_code, 200, created.text)
        cid = created.json()["id"]
        self.assertEqual(created.json()["issue_description"], "Router drops")
        self.assertEqual(self.client.get(f"{API}/support/complaints", headers=other).json(), [])
        self.assertEqual(self.client.get(f"{API}/admin/cases", headers=owner).status_code, 403)
        self.assertEqual(self.client.put(f"{API}/admin/cases/{cid}", headers=owner, json={"status": "resolved"}).status_code, 403)
        self.assertEqual(self.client.get(f"{API}/admin/cases?status_filter=invalid", headers=admin).status_code, 422)
        self.assertEqual(self.client.get(f"{API}/admin/cases?limit=0", headers=admin).status_code, 422)
        self.assertEqual(self.client.put(f"{API}/admin/cases/{cid}", headers=admin, json={"status": "closed", "internal_notes": "x" * 2001}).status_code, 422)
        self.assertEqual(self.client.get(f"{API}/admin/cases?status_filter=closed", headers=admin).json(), [])
        saved = self.client.put(f"{API}/admin/cases/{cid}", headers=admin, json={"status": "in_progress", "internal_notes": "Follow up privately"})
        self.assertEqual(saved.status_code, 200, saved.text)
        self.assertEqual(saved.json()["internal_notes"], "Follow up privately")
        self.assertEqual(self.client.get(f"{API}/admin/cases?status_filter=in_progress", headers=admin).json()[0]["id"], cid)
        self.assertEqual(self.client.get(f"{API}/support/complaints/{cid}", headers=owner).json()["status"], "in_progress")
        self.assertNotIn("internal_notes", self.client.get(f"{API}/support/complaints/{cid}", headers=owner).text)
        self.assertNotIn("Follow up privately", self.client.get(f"{API}/support/complaints", headers=owner).text)

    def test_admin_moderation_and_case_status_sync(self):
        _, owner = self.register("case2@example.com")
        _, other = self.register("othercase2@example.com")
        _, admin = self.register("admin2@example.com", admin=True)
        case = self.client.post(f"{API}/support/complaint", headers=owner, json={"issue_description": "Intermittent network"}).json()
        cid = case["id"]
        self.assertEqual(self.client.get(f"{API}/admin/cases", headers=owner).status_code, 403)
        self.assertEqual(self.client.get(f"{API}/support/complaints/{cid}", headers=other).status_code, 404)
        self.assertEqual(self.client.put(f"{API}/admin/cases/{cid}", headers=admin, json={"status": "invalid"}).status_code, 422)
        updated = self.client.put(f"{API}/admin/cases/{cid}", headers=admin, json={"status": "in_progress", "internal_notes": "Investigating"})
        self.assertEqual(updated.status_code, 200, updated.text)
        self.assertEqual(self.client.get(f"{API}/support/complaints/{cid}", headers=owner).json()["status"], "in_progress")
        self.assertNotIn("internal_notes", self.client.get(f"{API}/support/complaints", headers=owner).text)
        self.assertEqual(self.client.get(f"{API}/admin/cases?status_filter=in_progress", headers=admin).json()[0]["id"], cid)
        self.assertEqual(self.client.put(f"{API}/admin/cases/missing", headers=admin, json={"status": "resolved"}).status_code, 404)
        community_report = self.client.post(f"{API}/community/reports", headers=owner, json={
            "latitude": 19, "longitude": 72, "issue_type": "slow_internet", "severity": "low"}).json()
        self.assertEqual(self.client.get(f"{API}/community/reports").json(), [])
        self.assertEqual(self.client.put(f"{API}/admin/reports/{community_report['id']}", headers=admin, json={"status": "approved"}).status_code, 200)
        self.assertEqual(len(self.client.get(f"{API}/community/reports").json()), 1)
        with self.Session() as db:
            self.assertEqual(db.query(AuditLog).filter(AuditLog.action == "update_case").count(), 1)
            self.assertEqual(db.query(AuditLog).filter(AuditLog.action == "moderate_report").count(), 1)


if __name__ == "__main__":
    unittest.main()
