"""Mutation quota and public network probe abuse regressions."""
import tempfile
import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.main import app
from app.database.connection import Base, get_db
from app.database.models import user, network_test, community, diagnosis, report, complaint, audit  # noqa: F401
from app.database.models.user import User
from app.database.models.network_test import NetworkTest
from app.core.deps import get_current_user
from app.services import mutation_throttle
from app.api import network_speedtest


class MutationAbuseTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.engine = create_engine(f"sqlite:///{self.tmp.name}/isolated.db", connect_args={"check_same_thread": False})
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)
        with self.Session() as db:
            db.add_all([User(id="owner", email="owner@test.local", full_name="Owner", hashed_password="unused"),
                        User(id="other", email="other@test.local", full_name="Other", hashed_password="unused")])
            db.add(NetworkTest(id="test-owner", user_id="owner", download_mbps=20,
                               upload_mbps=10, ping_ms=20, jitter_ms=2))
            db.commit()
        self.user_id = "owner"

        def session():
            with self.Session() as db:
                yield db

        def actor():
            with self.Session() as db:
                return db.get(User, self.user_id)

        app.dependency_overrides[get_db] = session
        app.dependency_overrides[get_current_user] = actor
        mutation_throttle._history.clear()
        network_speedtest._ping_history.clear()
        network_speedtest._transfer_history.clear()
        self.client = TestClient(app)

    def tearDown(self):
        self.client.close()
        app.dependency_overrides.clear()
        mutation_throttle._history.clear()
        network_speedtest._ping_history.clear()
        network_speedtest._transfer_history.clear()
        self.engine.dispose()
        self.tmp.cleanup()

    def test_user_posting_quotas_are_separate_and_identity_scoped(self):
        cases = [('/api/v1/community/reports', {'latitude': 19, 'longitude': 72, 'issue_type': 'slow_internet', 'severity': 'low'}, 10),
                 ('/api/v1/support/complaint', {'issue_description': 'Slow service'}, 5),
                 ('/api/v1/reports/generate', {'network_test_id': 'test-owner'}, 10),
                 ('/api/v1/network-tests', {'download_mbps': 20, 'upload_mbps': 10, 'ping_ms': 20, 'jitter_ms': 2}, 30)]
        for path, payload, limit in cases:
            for _ in range(limit):
                response = self.client.post(path, json=payload)
                self.assertEqual(response.status_code, 200, (path, response.text))
            blocked = self.client.post(path, json=payload, headers={'X-Forwarded-For': 'fake'})
            self.assertEqual(blocked.status_code, 429, path)
            self.assertGreater(int(blocked.headers['Retry-After']), 0)
        self.user_id = 'other'
        self.assertEqual(self.client.post('/api/v1/support/complaint', json={'issue_description': 'Separate account'}).status_code, 200)

    def test_probe_bounded_and_forwarded_header_not_identity(self):
        for n in range(network_speedtest.PING_LIMIT):
            response = self.client.get('/api/net/ping', headers={'X-Forwarded-For': str(n)})
            self.assertEqual(response.status_code, 200)
        blocked = self.client.get('/api/net/ping', headers={'X-Forwarded-For': 'new'})
        self.assertEqual(blocked.status_code, 429)
        self.assertIn('Retry-After', blocked.headers)
        self.assertEqual(self.client.get('/api/net/ping?t=' + 'x' * 129).status_code, 422)

    def test_state_is_bounded(self):
        for i in range(mutation_throttle.MAX_KEYS + 2):
            mutation_throttle.throttle('test', str(i), limit=1)
        self.assertLessEqual(len(mutation_throttle._history), mutation_throttle.MAX_KEYS)
        for i in range(network_speedtest.MAX_TRANSFER_CLIENTS + 2):
            network_speedtest.ping(_request(str(i)), t=None)
        self.assertLessEqual(len(network_speedtest._ping_history), network_speedtest.MAX_TRANSFER_CLIENTS)
        for i in range(network_speedtest.MAX_TRANSFER_CLIENTS + 2):
            network_speedtest._reserve_transfer(_request(str(i)), 1)
        self.assertLessEqual(len(network_speedtest._transfer_history), network_speedtest.MAX_TRANSFER_CLIENTS)


def _request(peer):
    from starlette.requests import Request
    return Request({'type': 'http', 'method': 'GET', 'path': '/', 'headers': [], 'client': (peer, 1)})
