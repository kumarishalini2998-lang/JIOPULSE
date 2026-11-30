"""Phase 3 authentication safeguards on a disposable database."""
import tempfile
import unittest
from datetime import timedelta

import jwt
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.api import auth
from app.core import security
from app.database.connection import Base, get_db
from app.database.models import user, network_test, community, diagnosis, report, complaint, audit  # noqa: F401
from app.main import app


class AuthSafetyTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.engine = create_engine(f"sqlite:///{self.tmp.name}/test.db", connect_args={"check_same_thread": False})
        Base.metadata.create_all(self.engine)
        Session = sessionmaker(bind=self.engine)

        def isolated():
            with Session() as db:
                yield db
        app.dependency_overrides[get_db] = isolated
        auth._attempts.clear()
        self.client = TestClient(app)

    def tearDown(self):
        self.client.close()
        app.dependency_overrides.pop(get_db, None)
        auth._attempts.clear()
        self.engine.dispose()
        self.tmp.cleanup()

    def test_rate_limits_separate_actions_and_ignore_spoofed_forwarded_headers(self):
        for _ in range(10):
            self.assertEqual(self.client.post('/api/v1/auth/login', data={'username': 'unknown@example.com', 'password': 'wrong'}, headers={'X-Forwarded-For': 'random'}).status_code, 401)
        blocked = self.client.post('/api/v1/auth/login', data={'username': 'unknown@example.com', 'password': 'wrong'}, headers={'X-Forwarded-For': 'different'})
        self.assertEqual(blocked.status_code, 429)
        self.assertIn('Retry-After', blocked.headers)
        self.assertEqual(self.client.post('/api/v1/auth/register', json={'email': 'new@example.com', 'full_name': 'New', 'password': 'secure-password'}).status_code, 200)

    def test_recovery_disabled_without_delivery_even_for_known_account(self):
        self.client.post('/api/v1/auth/register', json={'email': 'known@example.com', 'full_name': 'Known', 'password': 'secure-password'})
        for email in ('known@example.com', 'unknown@example.com'):
            result = self.client.post('/api/v1/auth/forgot-password', json={'email': email})
            self.assertEqual(result.status_code, 503)
            self.assertNotIn(email, result.text)
            self.assertNotIn('sent', result.text)
        self.assertEqual(self.client.post('/api/v1/auth/reset-password', json={'token': 'garbage', 'new_password': 'new-password'}).status_code, 503)

    def test_scoped_recovery_proof_cannot_authenticate_or_survive_password_change(self):
        password_hash = security.hash_password('secure-password')
        token = security.create_recovery_token('account-id', password_hash)
        self.assertEqual(security.decode_recovery_token(token, password_hash), 'account-id')
        self.assertIsNone(security.decode_access_token(token))
        self.assertEqual(self.client.get('/api/v1/auth/me', headers={'Authorization': f'Bearer {token}'}).status_code, 401)
        self.assertIsNone(security.decode_recovery_token(token, security.hash_password('changed-password')))
        self.assertIsNone(security.decode_recovery_token(security.create_access_token({'sub': 'account-id'}), password_hash))
        expired = jwt.encode({'sub': 'account-id', 'purpose': 'password_reset', 'pwd': 'x', 'iat': 1, 'exp': 2}, security.settings.SECRET_KEY, algorithm=security.settings.ALGORITHM)
        self.assertIsNone(security.decode_recovery_token(expired, password_hash))
        self.assertEqual(security.decode_access_token(security.create_access_token({'sub': 'account-id', 'purpose': 'password_reset'}, timedelta(minutes=1)))['purpose'], 'access')


if __name__ == '__main__':
    unittest.main()
