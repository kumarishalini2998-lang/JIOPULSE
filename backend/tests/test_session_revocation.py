"""Account-wide token revocation on password change and explicit revoke."""
import tempfile
import unittest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.database.connection import Base, get_db
from app.database.models import user, network_test, community, diagnosis, report, complaint, audit, password_reset  # noqa: F401
from app.main import app


class SessionRevocationTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        engine = create_engine('sqlite:///' + self.tmp.name + '/test.db', connect_args={'check_same_thread': False})
        Base.metadata.create_all(engine)
        self.engine = engine
        Session = sessionmaker(bind=engine)
        def isolated():
            with Session() as db:
                yield db
        app.dependency_overrides[get_db] = isolated
        self.client = TestClient(app)
        registered = self.client.post('/api/v1/auth/register', json={
            'email': 'session@example.com', 'full_name': 'Session', 'password': 'old-password'})
        self.assertEqual(registered.status_code, 200, registered.text)
        self.token = registered.json()['access_token']

    def tearDown(self):
        self.client.close()
        app.dependency_overrides.pop(get_db, None)
        self.engine.dispose()
        self.tmp.cleanup()

    def headers(self, token=None):
        return {'Authorization': 'Bearer ' + (token or self.token)}

    def test_change_requires_old_password_and_revokes_all_sessions(self):
        path = '/api/v1/auth/change-password'
        self.assertEqual(self.client.post(path, json={'current_password': 'wrong', 'new_password': 'new-password'}, headers=self.headers()).status_code, 400)
        self.assertEqual(self.client.get('/api/v1/auth/me', headers=self.headers()).status_code, 200)
        self.assertEqual(self.client.post(path, json={'current_password': 'old-password', 'new_password': 'new-password'}, headers=self.headers()).status_code, 200)
        self.assertEqual(self.client.get('/api/v1/auth/me', headers=self.headers()).status_code, 401)
        self.assertEqual(self.client.post('/api/v1/auth/login', data={'username': 'session@example.com', 'password': 'old-password'}).status_code, 401)
        new = self.client.post('/api/v1/auth/login', data={'username': 'session@example.com', 'password': 'new-password'})
        self.assertEqual(new.status_code, 200)
        self.assertEqual(self.client.get('/api/v1/auth/me', headers=self.headers(new.json()['access_token'])).status_code, 200)

    def test_explicit_revoke_is_server_side(self):
        self.assertEqual(self.client.post('/api/v1/auth/revoke-sessions', headers=self.headers()).status_code, 200)
        self.assertEqual(self.client.get('/api/v1/auth/me', headers=self.headers()).status_code, 401)


if __name__ == '__main__':
    unittest.main()
