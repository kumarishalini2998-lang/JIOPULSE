"""Regression tests for moderation, analytics integrity and bounded core APIs."""
import tempfile
import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database.connection import Base, get_db
from app.database.models import user, network_test, community, diagnosis, report, complaint, audit  # noqa: F401
from app.database.models.user import User
from app.database.models.network_test import NetworkTest, TestSource
from app.database.models.community import CommunityReport, ReportStatus, IssueType, ReportSeverity
from app.core.deps import get_current_user, get_current_admin
from app.main import app


class CoreRoutesTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.engine = create_engine(f"sqlite:///{self.tmp.name}/test.db", connect_args={"check_same_thread": False})
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)
        with self.Session() as db:
            self.owner = User(email="owner@example.test", full_name="Owner", hashed_password="unused", role="admin")
            self.other = User(email="other@example.test", full_name="Other", hashed_password="unused")
            db.add_all([self.owner, self.other]); db.commit()
            db.refresh(self.owner); db.refresh(self.other)
            self.owner_id, self.other_id = self.owner.id, self.other.id
        def session():
            with self.Session() as db:
                yield db
        def acting_user():
            with self.Session() as db:
                return db.get(User, self.owner_id)
        app.dependency_overrides[get_db] = session
        app.dependency_overrides[get_current_user] = acting_user
        app.dependency_overrides[get_current_admin] = acting_user
        self.client = TestClient(app)

    def tearDown(self):
        self.client.close()
        app.dependency_overrides.clear()
        self.engine.dispose()
        self.tmp.cleanup()

    def test_community_requires_moderation_and_valid_location(self):
        payload = {"latitude": 19.077, "longitude": 72.878, "issue_type": "slow_internet", "severity": "medium", "is_demo": True}
        self.assertEqual(self.client.post("/api/v1/community/reports", json={**payload, "latitude": 999}).status_code, 422)
        self.assertEqual(self.client.post("/api/v1/community/reports", json=payload).status_code, 422)
        created = self.client.post("/api/v1/community/reports", json={key: value for key, value in payload.items() if key != "is_demo"})
        self.assertEqual(created.status_code, 200, created.text)
        self.assertEqual(created.json()["status"], "pending")
        self.assertFalse(created.json()["is_demo"])
        self.assertNotIn("user_id", created.json())
        self.assertEqual(self.client.get("/api/v1/community/reports").json(), [])
        report_id = created.json()["id"]
        approved = self.client.put(f"/api/v1/admin/reports/{report_id}", json={"status": "approved"})
        self.assertEqual(approved.status_code, 200, approved.text)
        self.assertEqual(len(self.client.get("/api/v1/community/reports").json()), 1)
        self.assertEqual(self.client.get("/api/v1/community/clusters").json(), [])
        self.assertEqual(self.client.get("/api/v1/community/stats").json()["total_reports"], 1)

    def test_demo_is_opt_in_and_excluded_from_stats(self):
        with self.Session() as db:
            db.add(CommunityReport(user_id=self.owner_id, latitude=19.08, longitude=72.88, geo_cell="19.08_72.88", issue_type=IssueType.SLOW_INTERNET, severity=ReportSeverity.LOW, status=ReportStatus.APPROVED, is_demo=True))
            db.add(NetworkTest(user_id=self.owner_id, source=TestSource.DEMO, download_mbps=30, upload_mbps=10, ping_ms=20, jitter_ms=2))
            db.commit()
        self.assertEqual(self.client.get("/api/v1/community/reports").json(), [])
        self.assertEqual(len(self.client.get("/api/v1/community/reports?include_demo=true").json()), 1)
        self.assertEqual(self.client.get("/api/v1/community/stats").json()["total_reports"], 0)
        self.assertEqual(self.client.get("/api/v1/analytics/summary").json()["total_tests"], 0)
        self.assertEqual(self.client.get("/api/v1/analytics/trends").json()["trends"], [])
        self.assertEqual(self.client.get("/api/v1/analytics/area-comparison").json()["areas"], [])

    def test_report_sources_and_limits(self):
        with self.Session() as db:
            t = NetworkTest(user_id=self.owner_id, source=TestSource.DEMO, download_mbps=30, upload_mbps=10, ping_ms=20, jitter_ms=2)
            db.add(t); db.commit(); db.refresh(t); tid = t.id
        response = self.client.post("/api/v1/reports/generate", json={"network_test_id": tid})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["source"], "demo")
        self.assertEqual(self.client.get("/api/v1/reports?limit=-1").status_code, 422)
        self.assertEqual(self.client.get("/api/v1/diagnosis/recent?limit=1000000").status_code, 422)
        self.assertEqual(self.client.post("/api/v1/reports/generate", json={"network_test_id": tid, "title": "x" * 256}).status_code, 422)
        self.assertEqual(self.client.get("/api/v1/admin/stats").status_code, 200)
        self.assertEqual(self.client.get("/api/v1/admin/reports?status_filter=invalid").status_code, 422)
