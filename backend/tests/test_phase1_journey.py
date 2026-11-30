"""Phase 1 API journeys against a disposable SQLite database, never the fixture DB."""
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from app.database.connection import Base, get_db
from app.database.models import audit, community, complaint, diagnosis, network_test, report, user  # noqa: F401
from app.database.models.user import User
from app.database.models.network_test import NetworkTest, TestSource
from app.database.models.diagnosis import Diagnosis
from app.database.models.report import DiagnosticReport
from app.database.models.community import CommunityReport
from app.main import app

API = "/api/v1"
MEASUREMENT = {
    "download_mbps": 12.5, "upload_mbps": 4.25, "ping_ms": 145,
    "jitter_ms": 27, "packet_loss_pct": 1.5, "isp_name": "Test ISP",
    "connection_type": "wifi", "download_samples": [12.0, 13.0],
}


class Phase1Journey(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix="jiopulse-phase1-")
        self.engine = create_engine(
            f"sqlite:///{Path(self.tmp.name) / 'journey.sqlite'}",
            connect_args={"check_same_thread": False},
        )
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)

        def isolated_session():
            with self.Session() as db:
                yield db

        # Override only the database: exercise real JWT authentication and admin checks.
        app.dependency_overrides[get_db] = isolated_session
        self.client = TestClient(app)

    def tearDown(self):
        self.client.close()
        app.dependency_overrides.pop(get_db, None)
        self.engine.dispose()
        self.tmp.cleanup()

    def register(self, email):
        response = self.client.post(f"{API}/auth/register", json={
            "email": email, "full_name": "Journey User", "password": "correct-password-123",
        })
        self.assertEqual(response.status_code, 200, response.text)
        body = response.json()
        self.assertEqual(body["user"]["role"], "user")
        self.assertEqual(body["token_type"], "bearer")
        return body["user"]["id"], {"Authorization": f"Bearer {body['access_token']}"}

    def test_auth_and_measurement_history_are_private_and_persisted(self):
        self.assertEqual(self.client.get(f"{API}/network-tests/latest").status_code, 401)
        owner_id, owner = self.register("owner@example.com")
        _, stranger = self.register("stranger@example.com")
        self.assertEqual(self.client.post(f"{API}/auth/register", json={
            "email": "owner@example.com", "full_name": "Duplicate", "password": "another-password",
        }).status_code, 400)
        self.assertEqual(self.client.post(f"{API}/auth/login", data={
            "username": "owner@example.com", "password": "wrong-password",
        }).status_code, 401)
        login = self.client.post(f"{API}/auth/login", data={
            "username": "owner@example.com", "password": "correct-password-123",
        })
        self.assertEqual(login.status_code, 200, login.text)
        self.assertEqual(login.json()["user"]["id"], owner_id)
        self.assertEqual(self.client.get(f"{API}/auth/me", headers=owner).json()["id"], owner_id)
        self.assertEqual(self.client.get(f"{API}/auth/me", headers={"Authorization": "Bearer invalid"}).status_code, 401)
        self.assertIsNone(self.client.get(f"{API}/network-tests/latest", headers=owner).json())
        self.assertEqual(self.client.get(f"{API}/network-tests", headers=owner).json(), [])
        self.assertEqual(self.client.post(f"{API}/network-tests", json=MEASUREMENT).status_code, 401)
        for bad in ({**MEASUREMENT, "download_mbps": -1}, {**MEASUREMENT, "source": "demo"},
                    {**MEASUREMENT, "ping_samples": [-1]}):
            self.assertEqual(self.client.post(f"{API}/network-tests", json=bad, headers=owner).status_code, 422)
        saved = self.client.post(f"{API}/network-tests", json=MEASUREMENT, headers=owner)
        self.assertEqual(saved.status_code, 200, saved.text)
        test = saved.json()
        self.assertEqual(test["source"], "real")
        self.assertEqual(test["download_mbps"], MEASUREMENT["download_mbps"])
        self.assertIsInstance(test["quality_score"], (float, int))
        self.assertTrue(test["quality_grade"])
        self.assertEqual(self.client.get(f"{API}/network-tests/latest", headers=owner).json(), test)
        self.assertEqual(self.client.get(f"{API}/network-tests?source=real", headers=owner).json(), [test])
        self.assertEqual(self.client.get(f"{API}/network-tests?source=demo", headers=owner).json(), [])
        self.assertEqual(self.client.get(f"{API}/network-tests/{test['id']}", headers=owner).json(), test)
        self.assertEqual(self.client.get(f"{API}/network-tests/{test['id']}", headers=stranger).status_code, 403)
        self.assertIsNone(self.client.get(f"{API}/network-tests/latest", headers=stranger).json())
        self.assertEqual(self.client.get(f"{API}/network-tests?limit=0", headers=owner).status_code, 422)
        with self.Session() as db:
            stored = db.get(NetworkTest, test["id"])
            self.assertEqual(stored.user_id, owner_id)
            self.assertEqual(stored.source, TestSource.REAL)
            self.assertEqual(stored.download_samples, MEASUREMENT["download_samples"])

    def test_diagnosis_and_backend_report_link_to_saved_test(self):
        _, owner = self.register("diagnosis@example.com")
        _, stranger = self.register("other@example.com")
        self.assertEqual(self.client.post(f"{API}/reports/generate", json={}, headers=owner).status_code, 400)
        measured = self.client.post(f"{API}/network-tests", json=MEASUREMENT, headers=owner).json()
        test_id = measured["id"]
        for path, body in (("diagnosis", {"network_test_id": "missing"}),
                           ("reports/generate", {"network_test_id": "missing"})):
            self.assertEqual(self.client.post(f"{API}/{path}", json=body, headers=owner).status_code, 404)
            self.assertEqual(self.client.post(f"{API}/{path}", json={"network_test_id": test_id}, headers=stranger).status_code, 403 if path == "diagnosis" else 404)
        self.assertEqual(self.client.post(f"{API}/diagnosis", json={"network_test_id": test_id}).status_code, 401)
        diagnosed = self.client.post(f"{API}/diagnosis", json={"network_test_id": test_id}, headers=owner)
        self.assertEqual(diagnosed.status_code, 200, diagnosed.text)
        finding = diagnosed.json()
        self.assertIn(finding["severity"], {"low", "medium", "high", "critical"})
        self.assertGreaterEqual(finding["confidence"], 0)
        self.assertLessEqual(finding["confidence"], 1)
        self.assertIsInstance(finding["evidence"], dict)
        self.assertIsInstance(finding["recommendations"], list)
        self.assertEqual(self.client.get(f"{API}/diagnosis/{finding['id']}", headers=owner).json(), finding)
        self.assertEqual(self.client.get(f"{API}/diagnosis/recent", headers=owner).json(), [finding])
        self.assertEqual(self.client.get(f"{API}/diagnosis/recent", headers=stranger).json(), [])
        self.assertEqual(self.client.get(f"{API}/diagnosis/{finding['id']}", headers=stranger).status_code, 403)
        self.assertEqual(self.client.post(f"{API}/reports/generate", json={"title": "Phase 1 results"}).status_code, 401)
        generated = self.client.post(f"{API}/reports/generate", json={"title": "Phase 1 results"}, headers=owner)
        self.assertEqual(generated.status_code, 200, generated.text)
        report_body = generated.json()
        self.assertEqual(report_body["source"], "real")
        self.assertEqual(report_body["summary"]["download_mbps"], MEASUREMENT["download_mbps"])
        self.assertEqual(report_body["diagnosis"]["condition"], finding["condition"])
        self.assertEqual(report_body["recommendations"], finding["recommendations"])
        self.assertEqual(self.client.get(f"{API}/reports/{report_body['id']}", headers=owner).json(), report_body)
        self.assertEqual(self.client.get(f"{API}/reports", headers=owner).json(), [report_body])
        self.assertEqual(self.client.get(f"{API}/reports", headers=stranger).json(), [])
        self.assertEqual(self.client.get(f"{API}/reports/{report_body['id']}", headers=stranger).status_code, 403)
        with self.Session() as db:
            self.assertEqual(db.get(Diagnosis, finding["id"]).network_test_id, test_id)
            self.assertEqual(db.get(DiagnosticReport, report_body["id"]).summary["ping_ms"], MEASUREMENT["ping_ms"])

    def test_community_submission_moderation_and_public_visibility(self):
        owner_id, owner = self.register("community@example.com")
        admin_id, admin = self.register("moderator@example.com")
        with self.Session() as db:
            db.get(User, admin_id).role = "admin"  # only test-side promotion; no public self-promotion API
            db.commit()
        payload = {"latitude": 19.077, "longitude": 72.878,
                   "issue_type": "slow_internet", "severity": "medium", "description": "Intermittent service"}
        self.assertEqual(self.client.post(f"{API}/community/reports", json=payload).status_code, 401)
        self.assertEqual(self.client.post(f"{API}/community/reports", json={**payload, "is_demo": True}, headers=owner).status_code, 422)
        self.assertEqual(self.client.post(f"{API}/community/reports", json={**payload, "latitude": 100}, headers=owner).status_code, 422)
        created = self.client.post(f"{API}/community/reports", json=payload, headers=owner)
        self.assertEqual(created.status_code, 200, created.text)
        entry = created.json()
        self.assertEqual((entry["latitude"], entry["longitude"]), (19.08, 72.88))
        self.assertEqual(entry["status"], "pending")
        self.assertFalse(entry["is_demo"])
        rid = entry["id"]
        self.assertEqual(self.client.get(f"{API}/community/reports").json(), [])
        self.assertEqual(self.client.get(f"{API}/community/stats").json()["total_reports"], 0)
        self.assertEqual(self.client.get(f"{API}/admin/reports").status_code, 401)
        self.assertEqual(self.client.get(f"{API}/admin/reports", headers=owner).status_code, 403)
        self.assertEqual(self.client.put(f"{API}/admin/reports/{rid}", json={"status": "approved"}, headers=owner).status_code, 403)
        self.assertEqual(self.client.put(f"{API}/admin/reports/{rid}", json={"status": "approved"}).status_code, 401)
        pending = self.client.get(f"{API}/admin/reports?status_filter=pending", headers=admin)
        self.assertEqual(pending.status_code, 200, pending.text)
        self.assertEqual([row["id"] for row in pending.json()], [rid])
        self.assertEqual(pending.json()[0]["user_id"], owner_id)
        self.assertEqual(self.client.put(f"{API}/admin/reports/{rid}", json={"status": "not-a-status"}, headers=admin).status_code, 400)
        self.assertEqual(self.client.put(f"{API}/admin/reports/missing", json={"status": "approved"}, headers=admin).status_code, 404)
        approved = self.client.put(f"{API}/admin/reports/{rid}", json={"status": "approved"}, headers=admin)
        self.assertEqual(approved.status_code, 200, approved.text)
        self.assertEqual(approved.json()["status"], "approved")
        public = self.client.get(f"{API}/community/reports").json()
        self.assertEqual([row["id"] for row in public], [rid])
        self.assertNotIn("user_id", public[0])
        self.assertEqual(self.client.get(f"{API}/community/stats").json()["total_reports"], 1)
        self.assertEqual(self.client.get(f"{API}/community/clusters").json(), [])
        self.assertEqual(self.client.get(f"{API}/community/reports?issue_type=poor_upload").json(), [])
        with self.Session() as db:
            stored = db.get(CommunityReport, rid)
            self.assertEqual(stored.geo_cell, "19.08_72.88")
            self.assertEqual(stored.reviewed_by, admin_id)
            self.assertIsNotNone(stored.reviewed_at)
        rejected = self.client.put(f"{API}/admin/reports/{rid}", json={"status": "rejected"}, headers=admin)
        self.assertEqual(rejected.status_code, 200, rejected.text)
        self.assertEqual(self.client.get(f"{API}/community/reports").json(), [])
        self.assertEqual(self.client.get(f"{API}/community/stats").json()["total_reports"], 0)


if __name__ == "__main__":
    unittest.main()
