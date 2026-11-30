"""Operations safety and telemetry tests; no live PostgreSQL needed."""
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from app.core.observability import endpoint_group
from scripts import check_ops, ops_jobs


class OperationsTests(unittest.TestCase):
    def test_isolated_restore_guard(self):
        source = 'postgresql://u:secret@localhost/jiopulse'
        for target in (source, 'postgresql://u:secret@localhost/another_database',
                       'postgresql://u:secret@prod.example/jiopulse_restore_1'):
            with self.assertRaises(ValueError):
                ops_jobs.assert_isolated(source, target)
        ops_jobs.assert_isolated(source, 'postgresql://u:secret@localhost/jiopulse_restore_test')

    def test_singleton_lock_and_status(self):
        with tempfile.TemporaryDirectory() as directory:
            state = Path(directory) / 'private'
            with ops_jobs.exclusive(state, 'retention') as locked:
                with self.assertRaisesRegex(ValueError, 'already running'):
                    with ops_jobs.exclusive(state, 'retention'):
                        pass
                ops_jobs.write_status(locked, 'retention', {'status': 'ok', 'backlog': {'owned_tests': 0}})
            self.assertEqual(check_ops.check(state, backup_hours=168), ['backup-restore: unreadable or absent status'])
            ops_jobs.write_status(state, 'backup-restore', {'status': 'ok', 'tables_checked': 2})
            self.assertEqual(check_ops.check(state), [])
            self.assertNotIn('secret', (state / 'retention.json').read_text())

    def test_failed_job_status_and_backlog_alert(self):
        with tempfile.TemporaryDirectory() as directory:
            state = Path(directory)
            ops_jobs.write_status(state, 'retention', {'status': 'backlog', 'backlog': {'owned_tests': 1}})
            ops_jobs.write_status(state, 'backup-restore', {'status': 'failed'})
            problems = check_ops.check(state)
            self.assertTrue(any('backlog' in value for value in problems))
            self.assertTrue(any('failed' in value for value in problems))

    def test_telemetry_group_excludes_identifiers(self):
        self.assertEqual(endpoint_group('/api/v1/users/some-user-id'), 'api')
        self.assertEqual(endpoint_group('/api/net/download'), 'probe')
        self.assertEqual(endpoint_group('/ready'), 'ready')

    def test_retention_bounded_and_backlog_visible(self):
        with patch('app.database.connection.SessionLocal') as session, patch('app.services.privacy.run_retention') as sweep, patch('app.services.privacy.retention_counts') as count:
            sweep.side_effect = [{'deleted_tests': 5}, {'deleted_tests': 1}]
            count.return_value = {'owned_tests': 0, 'unowned_tests': 0}
            self.assertEqual(ops_jobs.retention(5, 2)['deleted_tests'], 6)
            self.assertEqual(sweep.call_count, 2)


if __name__ == '__main__':
    unittest.main()
