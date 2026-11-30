"""Recovery email flow tests: isolated database and in-memory SMTP fake only."""
import tempfile
import unittest
from datetime import datetime, timedelta
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.api import auth
from app.config import Settings
from app.database.connection import Base, get_db
from app.database.models import user, network_test, community, diagnosis, report, complaint, audit  # noqa: F401
from app.database.models.password_reset import PasswordReset
from app.main import app
from app.core.security import verify_password, create_access_token


class FakeSMTP:
    messages = []
    fail = False

    def __init__(self, host, port, timeout):
        assert (host, port, timeout) == ('smtp.example.test', 587, 10)
        self.tls = False

    def __enter__(self):
        return self

    def __exit__(self, *_):
        pass

    def ehlo(self):
        pass

    def starttls(self):
        self.tls = True

    def login(self, username, password):
        assert self.tls and (username, password) == ('smtp-user', 'smtp-pass')

    def send_message(self, message):
        if self.fail:
            raise OSError('offline')
        self.messages.append(message)


class EmailRecoveryTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.engine = create_engine(f'sqlite:///{self.tmp.name}/test.db', connect_args={'check_same_thread': False})
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)

        def isolated():
            with self.Session() as db:
                yield db
        app.dependency_overrides[get_db] = isolated
        auth._attempts.clear()
        FakeSMTP.messages = []
        FakeSMTP.fail = False
        self.settings = Settings(SMTP_HOST='smtp.example.test', SMTP_USERNAME='smtp-user',
                                 SMTP_PASSWORD='smtp-pass', SMTP_FROM_EMAIL='noreply@example.test',
                                 RESET_PUBLIC_BASE_URL='https://app.example.test')
        self.config = patch.object(auth, 'get_settings', return_value=self.settings)
        self.transport = patch.object(auth.smtplib, 'SMTP', FakeSMTP)
        self.config.start()
        self.transport.start()
        self.client = TestClient(app)

    def tearDown(self):
        self.client.close()
        self.transport.stop()
        self.config.stop()
        app.dependency_overrides.pop(get_db, None)
        auth._attempts.clear()
        self.engine.dispose()
        self.tmp.cleanup()

    def register(self):
        result = self.client.post('/api/v1/auth/register', json={
            'email': 'known@example.com', 'full_name': 'Known', 'password': 'old-password'})
        self.assertEqual(result.status_code, 200, result.text)

    def forgot(self, email='known@example.com'):
        return self.client.post('/api/v1/auth/forgot-password', json={'email': email})

    def token(self):
        body = FakeSMTP.messages[-1].get_content()
        return parse_qs(urlsplit(body.splitlines()[1]).query)['token'][0]

    def reset(self, token, password='new-password'):
        return self.client.post('/api/v1/auth/reset-password', json={'token': token, 'new_password': password})

    def test_success_generic_and_single_use_after_new_session(self):
        self.register()
        original_session = self.client.post('/api/v1/auth/login', data={'username': 'known@example.com', 'password': 'old-password'}).json()['access_token']
        unknown = self.forgot('unknown@example.com')
        known = self.forgot()
        self.assertEqual((known.status_code, known.json()), (unknown.status_code, unknown.json()))
        self.assertEqual(len(FakeSMTP.messages), 1)
        token = self.token()
        self.assertNotIn(token, repr(self.settings))
        with self.Session() as db:
            challenge = db.query(PasswordReset).one()
            self.assertNotEqual(challenge.token_hash, token)
        self.assertEqual(self.client.get('/api/v1/auth/me', headers={'Authorization': f'Bearer {token}'}).status_code, 401)
        self.assertEqual(self.reset(token).status_code, 200)
        self.assertEqual(self.client.get('/api/v1/auth/me', headers={'Authorization': f'Bearer {original_session}'}).status_code, 401)
        self.assertEqual(self.reset(token).status_code, 400)
        self.assertEqual(self.client.post('/api/v1/auth/login', data={'username': 'known@example.com', 'password': 'new-password'}).status_code, 200)
        with self.Session() as db:
            self.assertIsNotNone(db.query(PasswordReset).one().consumed_at)

    def test_expiry_password_binding_and_bad_tokens(self):
        self.register()
        self.forgot()
        token = self.token()
        with self.Session() as db:
            db.query(PasswordReset).one().expires_at = datetime.utcnow() - timedelta(seconds=1)
            db.commit()
        self.assertEqual(self.reset(token).status_code, 400)
        self.forgot()
        second = self.token()
        with self.Session() as db:
            account = db.query(user.User).one()
            account.hashed_password = auth.hash_password('changed-password')
            db.commit()
        self.assertEqual(self.reset(second).status_code, 400)
        self.assertEqual(self.reset(create_access_token({'sub': 'unrelated'})).status_code, 400)
        self.assertEqual(self.reset('garbage').status_code, 400)
        self.assertEqual(self.reset(second, 'é' * 37).status_code, 422)

    def test_not_configured_or_transport_failure_fails_closed(self):
        self.register()
        with patch.object(auth, 'get_settings', return_value=Settings()):
            self.assertEqual(self.forgot().status_code, 503)
            self.assertEqual(self.reset('garbage').status_code, 503)
        FakeSMTP.fail = True
        self.assertEqual(self.forgot().status_code, 200)
        with self.Session() as db:
            self.assertEqual(db.query(PasswordReset).count(), 0)
        self.assertEqual(len(FakeSMTP.messages), 0)

    def test_configuration_requires_https_and_complete_smtp(self):
        self.assertTrue(self.settings.reset_email_enabled)
        for changes in ({'SMTP_PASSWORD': ''}, {'SMTP_HOST': ''},
                        {'RESET_PUBLIC_BASE_URL': 'http://app.example.test'},
                        {'RESET_PUBLIC_BASE_URL': 'https://app.example.test/other'}):
            self.assertFalse(self.settings.model_copy(update=changes).reset_email_enabled)


if __name__ == '__main__':
    unittest.main()
