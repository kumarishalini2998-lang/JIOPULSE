"""Privacy and retention regressions on a disposable SQLite schema."""
import tempfile
import unittest
from datetime import datetime, timedelta

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database.connection import Base, get_db
from app.database.models import audit, complaint, community, diagnosis, network_test, report, user  # noqa
from app.database.models.user import User
from app.database.models.network_test import NetworkTest
from app.database.models.diagnosis import Diagnosis, DiagnosisCondition, Severity
from app.database.models.report import DiagnosticReport
from app.database.models.audit import AuditLog
from app.database.models.community import CommunityReport, IssueType, ReportSeverity
from app.main import app
from app.services.privacy import run_retention, retention_counts

API = '/api/v1'


class PrivacyTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.engine = create_engine(f'sqlite:///{self.tmp.name}/privacy.db', connect_args={'check_same_thread': False})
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

    def register(self, email):
        result = self.client.post(f'{API}/auth/register', json={
            'email': email, 'full_name': 'Owner', 'password': 'safe-password-123'}).json()
        return result['user']['id'], {'Authorization': f"Bearer {result['access_token']}"}

    def test_preference_bounds_and_monitor_access(self):
        uid, headers = self.register('first@example.com')
        self.assertEqual(self.client.put(f'{API}/users/me/preferences', headers=headers, json={
            'data_retention_days': 0}).status_code, 422)
        self.assertEqual(self.client.put(f'{API}/users/me/preferences', headers=headers, json={
            'data_retention_days': 30}).json()['data_retention_days'], 30)
        self.assertEqual(self.client.get(f'{API}/users/me/privacy', headers=headers).json()['data_retention_days'], 30)
        self.assertEqual(self.client.get(f'{API}/admin/monitoring/retention').status_code, 401)
        self.assertEqual(self.client.get(f'{API}/admin/monitoring/retention', headers=headers).status_code, 403)
        with self.Session() as db:
            db.get(User, uid).role = 'admin'
            db.commit()
        self.assertEqual(self.client.get(f'{API}/admin/monitoring/retention', headers=headers).json()['scheduler'], 'external')

    def test_retention_cascade_boundary_and_repeat(self):
        uid, headers = self.register('retention@example.com')
        self.client.put(f'{API}/users/me/preferences', headers=headers, json={'data_retention_days': 30})
        now = datetime(2026, 11, 29)
        with self.Session() as db:
            old = NetworkTest(user_id=uid, timestamp=now - timedelta(days=31), download_mbps=1,
                              upload_mbps=1, ping_ms=1, jitter_ms=1)
            keep = NetworkTest(user_id=uid, timestamp=now - timedelta(days=30), download_mbps=1,
                               upload_mbps=1, ping_ms=1, jitter_ms=1)
            db.add_all([old, keep]); db.flush()
            diag = Diagnosis(network_test_id=old.id, user_id=uid, condition=DiagnosisCondition.NORMAL,
                             severity=Severity.LOW, confidence=1)
            db.add(diag); db.flush()
            db.add(DiagnosticReport(user_id=uid, network_test_id=old.id, diagnosis_id=diag.id,
                                    title='Private snapshot', generated_at=now))
            db.commit()
            self.assertEqual(retention_counts(db, now)['owned_tests'], 1)
            self.assertEqual(run_retention(db, now, batch_size=1)['deleted_tests'], 1)
            self.assertEqual(db.query(DiagnosticReport).count(), 0)
            self.assertEqual(db.query(Diagnosis).count(), 0)
            self.assertEqual(db.query(NetworkTest).count(), 1)
            self.assertEqual(run_retention(db, now)['deleted_tests'], 0)
            self.assertRaises(ValueError, run_retention, db, now, 0)

    def test_linked_records_and_audits_are_purged_without_touching_unrelated_rows(self):
        owner, headers = self.register("links@example.com")
        other, _ = self.register("links-other@example.com")
        now = datetime(2026, 11, 29)
        with self.Session() as db:
            test = NetworkTest(user_id=owner, timestamp=now - timedelta(days=91),
                               download_mbps=1, upload_mbps=1, ping_ms=1, jitter_ms=1)
            db.add(test); db.flush()
            diagnosis = Diagnosis(network_test_id=test.id, user_id=owner,
                                  condition=DiagnosisCondition.NORMAL, severity=Severity.LOW, confidence=1)
            db.add(diagnosis); db.flush()
            report = DiagnosticReport(user_id=other, network_test_id=test.id,
                                      diagnosis_id=diagnosis.id, title="linked snapshot", generated_at=now)
            db.add(report); db.flush()
            for kind, entity_id in (("network_test", test.id), ("diagnosis", diagnosis.id),
                                    ("diagnostic_report", report.id)):
                db.add(AuditLog(user_id=other, action="linked", entity_type=kind,
                                entity_id=entity_id, created_at=now))
            db.add(AuditLog(user_id=other, action="unrelated", created_at=now))
            db.commit()
            self.assertEqual(run_retention(db, now)["deleted_tests"], 1)
            self.assertEqual(db.query(DiagnosticReport).count(), 0)
            self.assertEqual([a.action for a in db.query(AuditLog).all()], ["unrelated"])

    def test_account_deletion_removes_public_and_private_data(self):
        uid, headers = self.register('delete@example.com')
        other, other_headers = self.register('moderator@example.com')
        with self.Session() as db:
            db.add(CommunityReport(user_id=uid, reviewed_by=other, latitude=19, longitude=72,
                                   issue_type=IssueType.SLOW_INTERNET, severity=ReportSeverity.LOW))
            db.add(CommunityReport(user_id=other, reviewed_by=uid, latitude=19, longitude=72,
                                   issue_type=IssueType.SLOW_INTERNET, severity=ReportSeverity.LOW))
            db.add(NetworkTest(user_id=uid, download_mbps=1, upload_mbps=1, ping_ms=1, jitter_ms=1))
            db.add(AuditLog(user_id=uid, action='sample'))
            db.commit()
        self.assertEqual(self.client.request('DELETE', f'{API}/users/me', headers=headers, json={'confirmation': 'wrong'}).status_code, 422)
        self.assertEqual(self.client.request('DELETE', f'{API}/users/me', headers=headers, json={'confirmation': 'DELETE'}).status_code, 204)
        self.assertEqual(self.client.get(f'{API}/auth/me', headers=headers).status_code, 401)
        self.assertEqual(self.client.get(f'{API}/auth/me', headers=other_headers).status_code, 200)
        with self.Session() as db:
            self.assertEqual(db.query(CommunityReport).count(), 1)
            self.assertIsNone(db.query(CommunityReport).first().reviewed_by)
            self.assertEqual(db.query(NetworkTest).count(), 0)
            self.assertEqual(db.query(AuditLog).count(), 0)
