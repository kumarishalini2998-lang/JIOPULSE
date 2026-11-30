"""Production configuration and DB-readiness regression tests."""
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy.exc import OperationalError

from app.config import DEV_SECRET, Settings
from app.main import app


class ProductionSettingsTests(unittest.TestCase):
    def test_development_defaults_remain_available(self):
        config = Settings(_env_file=None)
        self.assertEqual(config.APP_ENV, "development")
        self.assertEqual(config.DATABASE_URL, "sqlite:///./jiopulse.db")

    def test_production_requires_secret_and_database(self):
        with self.assertRaisesRegex(ValidationError, "SECRET_KEY"):
            Settings(APP_ENV="production", _env_file=None)
        with self.assertRaisesRegex(ValidationError, "DATABASE_URL"):
            Settings(APP_ENV="production", SECRET_KEY="x" * 40, _env_file=None)

    def test_production_rejects_sqlite_and_incomplete_postgres(self):
        for url in ("sqlite:////tmp/prod.db", "postgresql://localhost/mydb", "postgresql://u:p@localhost"):
            with self.subTest(url=url), self.assertRaisesRegex(ValidationError, "PostgreSQL"):
                Settings(APP_ENV="production", SECRET_KEY="x" * 40, DATABASE_URL=url, _env_file=None)

    def test_production_valid_and_unknown_env_rejected(self):
        config = Settings(APP_ENV="production", SECRET_KEY="x" * 40,
                          DATABASE_URL="postgresql://u:p@localhost:5432/mydb", EDGE_LIMITS_CONFIRMED=True, _env_file=None)
        self.assertEqual(config.APP_ENV, "production")
        staging = Settings(APP_ENV="staging", SECRET_KEY="y" * 40,
                           DATABASE_URL="postgresql://u:p@localhost:5432/staging", _env_file=None)
        self.assertEqual(staging.APP_ENV, "staging")
        with self.assertRaisesRegex(ValidationError, "EDGE_LIMITS_CONFIRMED"):
            Settings(APP_ENV="production", SECRET_KEY="x" * 40,
                     DATABASE_URL="postgresql://u:p@localhost:5432/mydb", _env_file=None)
        with self.assertRaisesRegex(ValidationError, "APP_ENV"):
            Settings(APP_ENV="prod", SECRET_KEY=DEV_SECRET, _env_file=None)


class ReadinessTests(unittest.TestCase):
    def test_ready_and_live_on_db_success(self):
        with patch("app.main.engine") as engine:
            with TestClient(app) as client:
                self.assertEqual(client.get("/health").status_code, 200)
                response = client.get("/ready")
            self.assertEqual(response.status_code, 200)
            engine.connect.return_value.__enter__.return_value.execute.assert_called_once()

    def test_db_failure_does_not_leak_details_or_change_liveness(self):
        with patch("app.main.engine") as engine:
            engine.connect.side_effect = OperationalError("SELECT 1", {}, Exception("private db details"))
            with TestClient(app) as client:
                response = client.get("/ready")
                live = client.get("/health")
            self.assertEqual(response.status_code, 503)
            self.assertNotIn("private db details", response.text)
            self.assertEqual(live.status_code, 200)

    def test_staging_schema_mismatch_fails_readiness(self):
        with patch('app.main.settings') as config, patch('app.main.engine') as engine:
            config.APP_ENV = 'staging'
            connection = engine.connect.return_value.__enter__.return_value
            connection.execute.return_value.__iter__.return_value = iter([])
            with TestClient(app) as client:
                response = client.get('/ready')
            self.assertEqual(response.status_code, 503)
            self.assertEqual(response.json()['detail'], 'Schema migration mismatch')

    def test_production_lifespan_never_initializes_schema(self):
        with patch("app.main.settings") as settings, patch("app.main.init_db") as init_db:
            settings.APP_ENV = "production"
            with TestClient(app) as client:
                self.assertEqual(client.get("/health").status_code, 200)
            init_db.assert_not_called()
