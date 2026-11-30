"""Authentication and measurement input regressions."""
import tempfile
import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.security import create_access_token, hash_password, verify_password
from app.database.connection import Base, get_db
from app.database.models import user, network_test, community, diagnosis, report, complaint, audit  # noqa: F401
from app.database.models.user import User
from app.main import app


class SecurityRegressions(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.engine = create_engine(f"sqlite:///{self.tmp.name}/test.db", connect_args={"check_same_thread": False})
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)

        def session():
            with self.Session() as db:
                yield db

        app.dependency_overrides[get_db] = session
        self.client = TestClient(app)

    def tearDown(self):
        self.client.close()
        app.dependency_overrides.clear()
        self.engine.dispose()
        self.tmp.cleanup()

    def test_deactivated_and_deleted_accounts_cannot_use_existing_tokens(self):
        with self.Session() as db:
            account = User(email="inactive@example.test", full_name="Inactive", hashed_password=hash_password("password123"))
            db.add(account)
            db.commit()
            account_id = account.id
        headers = {"Authorization": f"Bearer {create_access_token({'sub': account_id, 'sv': 0})}"}
        self.assertEqual(self.client.get("/api/v1/auth/me", headers=headers).status_code, 200)
        with self.Session() as db:
            db.get(User, account_id).is_active = False
            db.commit()
        self.assertEqual(self.client.get("/api/v1/auth/me", headers=headers).status_code, 401)
        self.assertEqual(self.client.post("/api/v1/network-tests", json={"download_mbps": 1, "upload_mbps": 1, "ping_ms": 1, "jitter_ms": 1}, headers=headers).status_code, 401)
        with self.Session() as db:
            db.delete(db.get(User, account_id))
            db.commit()
        self.assertEqual(self.client.get("/api/v1/auth/me", headers=headers).status_code, 401)

    def test_bcrypt_does_not_accept_truncated_password_collision(self):
        password = "a" * 72
        hashed = hash_password(password)
        self.assertTrue(verify_password(password, hashed))
        self.assertFalse(verify_password(password + "different", hashed))
        with self.assertRaises(ValueError):
            hash_password(password + "different")
        valid = self.client.post("/api/v1/auth/register", json={"email": "valid@example.com", "full_name": "Valid", "password": "é" * 32})
        self.assertEqual(valid.status_code, 200, valid.text)
        self.assertEqual(self.client.post("/api/v1/auth/register", json={"email": "new@example.com", "full_name": "New", "password": "é" * 37}).status_code, 422)

    def test_measurement_samples_and_source_validated(self):
        with self.Session() as db:
            account = User(email="tester@example.test", full_name="Tester", hashed_password="unused")
            db.add(account)
            db.commit()
            account_id = account.id
        headers = {"Authorization": f"Bearer {create_access_token({'sub': account_id, 'sv': 0})}"}
        base = {"download_mbps": 10, "upload_mbps": 5, "ping_ms": 20, "jitter_ms": 2}
        for field in ("download_samples", "upload_samples", "ping_samples"):
            for value in ("NaN", "Infinity", -1):
                response = self.client.post("/api/v1/network-tests", json={**base, field: [value]}, headers=headers)
                self.assertEqual(response.status_code, 422, (field, value, response.text))
        self.assertEqual(self.client.post("/api/v1/network-tests", json={**base, "source": "unrecognized"}, headers=headers).status_code, 422)
        self.assertEqual(self.client.post("/api/v1/network-tests", json={**base, "source": "demo", "ping_samples": [1.5]}, headers=headers).status_code, 422)
        self.assertEqual(self.client.post("/api/v1/network-tests", json={**base, "ping_samples": [1.5]}, headers=headers).json()["source"], "real")
        self.assertEqual(self.client.get("/api/v1/analytics/summary", headers=headers).json()["total_tests"], 1)


if __name__ == "__main__":
    unittest.main()
