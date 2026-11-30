"""Additional security and actual transfer behavior regressions (no external network)."""
import asyncio
import tempfile
import unittest
from unittest.mock import patch

from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from starlette.requests import Request

from app.api import network_speedtest as speed
from app.database.connection import Base, get_db
from app.database.models import user, network_test, community, diagnosis, report, complaint, audit  # noqa: F401
from app.main import app


def request_for(method, body=b"", headers=None, host="127.0.0.1"):
    async def receive():
        return {"type": "http.request", "body": body, "more_body": False}
    return Request({"type": "http", "method": method, "path": "/api/net/upload",
                    "headers": headers or [], "client": (host, 1234)}, receive)


class TransferTests(unittest.TestCase):
    def setUp(self):
        speed._transfer_history.clear()

    def tearDown(self):
        speed._transfer_history.clear()

    def test_download_budget_and_random_response(self):
        req = request_for("GET")
        response = speed.download(req, bytes=4096)
        self.assertEqual(response.headers["content-length"], "4096")
        async def read():
            return b"".join([part async for part in response.body_iterator])
        self.assertEqual(len(asyncio.run(read())), 4096)
        with patch.object(speed, "TRANSFER_BUDGET_BYTES", 4096):
            with self.assertRaises(HTTPException) as err:
                speed.download(req, bytes=1000)
        self.assertEqual(err.exception.status_code, 429)
        self.assertEqual(speed.download(request_for("GET", host="other"), bytes=1000).status_code, 200)

    def test_upload_limits_chunked_transfer(self):
        with patch.object(speed, "TRANSFER_BUDGET_BYTES", 4):
            self.assertEqual(asyncio.run(speed.upload(request_for("POST", b"abc"))).status_code, 200)
            with self.assertRaises(HTTPException) as err:
                asyncio.run(speed.upload(request_for("POST", b"de")))
        self.assertEqual(err.exception.status_code, 429)


class ApiHardeningTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.engine = create_engine(f"sqlite:///{self.tmp.name}/test.db", connect_args={"check_same_thread": False})
        Base.metadata.create_all(self.engine)
        Session = sessionmaker(bind=self.engine)
        def get_test_db():
            with Session() as db:
                yield db
        app.dependency_overrides[get_db] = get_test_db
        self.client = TestClient(app)

    def tearDown(self):
        self.client.close()
        app.dependency_overrides.clear()
        self.engine.dispose()
        self.tmp.cleanup()

    def test_registration_login_and_untrusted_fields(self):
        user = {"email": "a@example.com", "full_name": "A", "password": "my-secret-pass"}
        registered = self.client.post("/api/v1/auth/register", json=user)
        self.assertEqual(registered.status_code, 200, registered.text)
        self.assertEqual(self.client.post("/api/v1/auth/register", json=user).status_code, 400)
        token = self.client.post("/api/v1/auth/login", data={"username": user["email"], "password": user["password"]}).json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        payload = {"download_mbps": 12, "upload_mbps": 4, "ping_ms": 30, "jitter_ms": 2}
        self.assertEqual(self.client.post("/api/v1/network-tests", json={**payload, "ip_address": "192.0.2.5"}, headers=headers).status_code, 422)
        created = self.client.post("/api/v1/network-tests", json=payload, headers=headers)
        self.assertEqual(created.status_code, 200, created.text)
        self.assertEqual(self.client.get("/api/v1/network-tests/latest", headers=headers).json()["id"], created.json()["id"])
        diagnosis = self.client.post("/api/v1/diagnosis", json={"network_test_id": created.json()["id"]}, headers=headers)
        self.assertEqual(diagnosis.status_code, 200, diagnosis.text)
        report = self.client.post("/api/v1/reports/generate", json={}, headers=headers)
        self.assertEqual(report.status_code, 200, report.text)
        self.assertEqual(report.json()["source"], "real")
        self.assertEqual(self.client.get("/api/v1/admin/users", headers=headers).status_code, 403)
        self.assertEqual(self.client.get("/api/v1/community/reports").status_code, 200)
        self.assertEqual(self.client.get("/api/v1/analytics/summary", headers=headers).json()["total_tests"], 1)
