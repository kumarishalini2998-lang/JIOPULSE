"""CORS configuration should never reflect arbitrary LAN hosts."""
import os
import subprocess
import sys
import unittest
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]


class CorsConfigTests(unittest.TestCase):
    def run_app(self, origins):
        env = {**os.environ, "BACKEND_CORS_ORIGINS": origins}
        script = '''
from fastapi.testclient import TestClient
from app.main import app
with TestClient(app) as client:
    for origin in ("http://192.168.1.8:5173", "http://evil.example"):
        r = client.options("/api/v1/auth/me", headers={
            "Origin": origin,
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "Authorization",
        })
        print(origin, r.status_code, r.headers.get("access-control-allow-origin"), r.headers.get("access-control-allow-credentials"))
'''
        return subprocess.run([sys.executable, "-c", script], cwd=BACKEND, env=env, capture_output=True, text=True)

    def test_explicit_origin_only_and_no_credentials(self):
        result = self.run_app("http://192.168.1.8:5173")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("http://192.168.1.8:5173 200 http://192.168.1.8:5173 None", result.stdout)
        self.assertIn("http://evil.example 400 None None", result.stdout)

    def test_wildcard_is_rejected(self):
        result = self.run_app("*")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("explicit http(s) origins", result.stderr)


if __name__ == "__main__":
    unittest.main()
