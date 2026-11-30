"""Release gate must not mutate a database or create missing database files."""
import os
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "check_release.py"


class ReleaseGateTests(unittest.TestCase):
    def test_missing_database_is_rejected_without_creation(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "missing.db"
            result = subprocess.run([sys.executable, str(SCRIPT), "--database", str(path)], capture_output=True, text=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertFalse(path.exists())

    def test_known_demo_accounts_block_release_without_mutation(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "fixture.db"
            with sqlite3.connect(path) as db:
                db.execute("CREATE TABLE users(email TEXT, role TEXT, is_active INTEGER)")
                db.execute("INSERT INTO users VALUES ('admin@jiopulse.com', 'admin', 1)")
            before = path.read_bytes()
            result = subprocess.run([sys.executable, str(SCRIPT), "--database", str(path)], capture_output=True, text=True)
            self.assertEqual(result.returncode, 1)
            self.assertIn("BLOCKED", result.stderr)
            self.assertEqual(path.read_bytes(), before)

    def test_other_accounts_pass_but_gate_disclaims_completeness(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "fixture.db"
            with sqlite3.connect(path) as db:
                db.execute("CREATE TABLE users(email TEXT, role TEXT, is_active INTEGER)")
                db.execute("INSERT INTO users VALUES ('owner@example.com', 'user', 1)")
            result = subprocess.run([sys.executable, str(SCRIPT), "--database", str(path)], capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertIn("not a complete security audit", result.stdout)
