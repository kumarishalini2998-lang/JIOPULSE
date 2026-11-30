"""Speed endpoint correctness and bounds."""
import asyncio
import unittest

from fastapi import HTTPException
from starlette.requests import Request
from app.api.network_speedtest import download, upload, MAX_UPLOAD_BYTES, TRANSFER_BUDGET_BYTES


class SpeedEndpointTests(unittest.TestCase):
    def test_download_exact_random_length(self):
        response = download(Request({"type": "http", "method": "GET", "path": "/api/net/download", "headers": [], "client": ("test-download", 1)}), bytes=130_001)
        async def collect():
            return b"".join([chunk async for chunk in response.body_iterator])
        data = asyncio.run(collect())
        self.assertEqual(len(data), 130_001)
        self.assertEqual(response.headers["content-length"], "130001")
        self.assertEqual(response.headers["cache-control"], "no-store, no-cache, must-revalidate")
        self.assertNotEqual(data[:64], data[64:128])

    def test_upload_acknowledges_actual_received_bytes(self):
        async def receive():
            return {"type": "http.request", "body": b"abc", "more_body": False}
        request = Request({"type": "http", "method": "POST", "path": "/api/net/upload", "headers": []}, receive)
        response = asyncio.run(upload(request))
        self.assertIn(b'"received":3', response.body)

    def test_upload_budget_rejection_drains_declared_body_before_429(self):
        async def receive():
            received.append(True)
            return {"type": "http.request", "body": b"abc", "more_body": False}
        received = []
        client = ("budgeted-upload-test", 1)
        download(Request({"type": "http", "method": "GET", "path": "/api/net/download",
                          "headers": [], "client": client}), bytes=8_000_000)
        for _ in range(3):
            download(Request({"type": "http", "method": "GET", "path": "/api/net/download",
                              "headers": [], "client": client}), bytes=8_000_000)
        self.assertEqual(TRANSFER_BUDGET_BYTES, 32_000_000)
        request = Request({"type": "http", "method": "POST", "path": "/api/net/upload",
                           "headers": [(b"content-length", b"3")], "client": client}, receive)
        with self.assertRaises(HTTPException) as error:
            asyncio.run(upload(request))
        self.assertEqual(error.exception.status_code, 429)
        self.assertGreaterEqual(int(error.exception.headers["Retry-After"]), 1)
        self.assertEqual(len(received), 1)

    def test_upload_rejects_oversized_length(self):
        async def receive():
            raise AssertionError("should reject before reading")
        request = Request({"type": "http", "method": "POST", "path": "/api/net/upload",
                           "headers": [(b"content-length", str(MAX_UPLOAD_BYTES + 1).encode())]}, receive)
        with self.assertRaises(HTTPException) as error:
            asyncio.run(upload(request))
        self.assertEqual(error.exception.status_code, 413)

    def test_upload_rejects_negative_length(self):
        async def receive():
            raise AssertionError("should reject before reading")
        request = Request({"type": "http", "method": "POST", "path": "/api/net/upload",
                           "headers": [(b"content-length", b"-1")]}, receive)
        with self.assertRaises(HTTPException) as error:
            asyncio.run(upload(request))
        self.assertEqual(error.exception.status_code, 400)

    def test_upload_rejects_oversized_stream(self):
        async def receive():
            return {"type": "http.request", "body": b"x" * (MAX_UPLOAD_BYTES + 1), "more_body": False}
        request = Request({"type": "http", "method": "POST", "path": "/api/net/upload", "headers": []}, receive)
        with self.assertRaises(HTTPException) as error:
            asyncio.run(upload(request))
        self.assertEqual(error.exception.status_code, 413)


if __name__ == "__main__":
    unittest.main()

class SpeedIntegrityTests(unittest.TestCase):
    def test_upload_rejects_body_larger_than_declared_length(self):
        async def receive():
            return {"type": "http.request", "body": b"abcd", "more_body": False}
        request = Request({"type": "http", "method": "POST", "path": "/api/net/upload",
                           "headers": [(b"content-length", b"3")], "client": ("length-mismatch-test", 1)}, receive)
        with self.assertRaises(HTTPException) as error:
            asyncio.run(upload(request))
        self.assertEqual(error.exception.status_code, 400)

    def test_upload_rejects_body_shorter_than_declared_length(self):
        async def receive():
            return {"type": "http.request", "body": b"ab", "more_body": False}
        request = Request({"type": "http", "method": "POST", "path": "/api/net/upload",
                           "headers": [(b"content-length", b"3")], "client": ("short-body-test", 1)}, receive)
        with self.assertRaises(HTTPException) as error:
            asyncio.run(upload(request))
        self.assertEqual(error.exception.status_code, 400)
