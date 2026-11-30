"""Offline fail-closed schema checks; live PostgreSQL verification runs separately."""
import importlib.util
from pathlib import Path
import subprocess
import sys
import unittest
from unittest.mock import patch

SCRIPT = Path(__file__).resolve().parents[1] / 'scripts' / 'check_schema.py'
sys.path.insert(0, str(SCRIPT.parent))
spec = importlib.util.spec_from_file_location('check_schema', SCRIPT)
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)


class SchemaGateTests(unittest.TestCase):
    def test_index_definition_handles_postgres_quoted_timestamp(self):
        class Index:
            unique = False
            columns = (type('Column', (), {'name': 'timestamp'})(),)

        index = Index()
        self.assertTrue(mod.index_definition_matches(
            'CREATE INDEX ix_network_tests_timestamp ON public.network_tests USING btree ("timestamp")', index
        ))
        self.assertTrue(mod.index_definition_matches(
            'CREATE INDEX ix_network_tests_timestamp ON public.network_tests USING btree (timestamp)', index
        ))
        self.assertFalse(mod.index_definition_matches('', index))
        self.assertFalse(mod.index_definition_matches(
            'CREATE INDEX ix_network_tests_timestamp ON public.network_tests USING btree (source)', index
        ))
        self.assertFalse(mod.index_definition_matches(
            'CREATE UNIQUE INDEX ix_network_tests_timestamp ON public.network_tests USING btree ("timestamp")', index
        ))

    def test_rejects_sqlite_and_invalid_urls_without_connection(self):
        for url in ('sqlite:///tmp/test.db', 'postgresql:///test', 'postgresql://host/', ''):
            with self.subTest(url=url), self.assertRaises(ValueError):
                mod.normalize_url(url)
        self.assertEqual(mod.normalize_url('postgresql+psycopg://host/test'), 'postgresql://host/test')

    def test_cli_rejects_sqlite_and_does_not_create_file(self):
        result = subprocess.run([sys.executable, str(SCRIPT), '--database-url', 'sqlite:////tmp/schema_gate_does_not_exist.db'],
                                capture_output=True, text=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('SQLite is unsupported', result.stderr)
        self.assertFalse(Path('/tmp/schema_gate_does_not_exist.db').exists())

    def test_missing_history_fails_closed(self):
        class Cursor:
            def __enter__(self): return self
            def __exit__(self, *_): pass
            def execute(self, query): pass
            def fetchone(self): return self.results.pop(0)
            results = [('public',), (None,)]
        class Connection:
            def cursor(self): return Cursor()
        self.assertIn('migrations not verified', mod.check(Connection())[0])

    def test_pending_migration_fails_even_if_schema_matches(self):
        class Cursor:
            def __init__(self): self.query = ''
            def __enter__(self): return self
            def __exit__(self, *_): pass
            def execute(self, query): self.query = query
            def fetchone(self): return ('public',) if 'current_schema' in self.query else ('schema_migrations',)
            def fetchall(self): return []
        class Connection:
            def cursor(self): return Cursor()
        with patch.object(mod, 'plan', return_value=[Path('0004_pending.sql')]):
            problems = mod.check(Connection())
        self.assertTrue(any('pending migrations' in p for p in problems))
        self.assertTrue(any('missing table' in p for p in problems))


if __name__ == '__main__':
    unittest.main()
