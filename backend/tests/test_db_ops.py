"""Offline safety tests: no database, pg_dump or production data touched."""
import importlib.util
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]


def load(name):
    spec = importlib.util.spec_from_file_location(name, ROOT / 'scripts' / (name + '.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class DBOperationsTest(unittest.TestCase):
    def test_migration_checksums_and_order(self):
        mod = load('db_migrate')
        scripts = mod.files()
        self.assertTrue(scripts)
        self.assertEqual(mod.plan({}, scripts), scripts)
        import hashlib
        applied = {scripts[0].name: hashlib.sha256(scripts[0].read_bytes()).hexdigest()}
        self.assertEqual(mod.plan(applied, scripts), scripts[1:])
        with self.assertRaisesRegex(ValueError, 'checksum'):
            mod.plan({scripts[0].name: '0' * 64}, scripts)
        with self.assertRaisesRegex(ValueError, 'unknown'):
            mod.plan({'unknown.sql': '0' * 64}, scripts)

    def test_backup_refuses_overwrite_before_any_subprocess(self):
        mod = load('db_backup')
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'existing.dump'
            path.write_text('keep')
            with patch.object(mod.subprocess, 'run') as runner:
                with self.assertRaises(FileExistsError):
                    mod.run(['backup', '--database-url', 'postgresql://localhost/test', '--output', str(path)])
                runner.assert_not_called()
            self.assertEqual(path.read_text(), 'keep')

    def test_backup_rejects_sqlite(self):
        mod = load('db_backup')
        with self.assertRaises(SystemExit):
            mod.run(['backup', '--database-url', 'sqlite:///tmp/test.db', '--output', '/tmp/test.dump'])


if __name__ == '__main__':
    unittest.main()

class DBOperationsRegressionTest(unittest.TestCase):
    def test_backup_symlink_output_does_not_replace_target(self):
        mod = load('db_backup')
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory) / 'target.dump'
            target.write_text('keep')
            output = Path(directory) / 'link.dump'
            output.symlink_to(target)
            with patch.object(mod.subprocess, 'run') as runner:
                with self.assertRaises(FileExistsError):
                    mod.run(['backup', '--database-url', 'postgresql://localhost/test', '--output', str(output)])
                runner.assert_not_called()
            self.assertEqual(target.read_text(), 'keep')
            self.assertTrue(output.is_symlink())

    def test_backup_hides_password_from_argv_and_cleans_failed_archive(self):
        import subprocess
        mod = load('db_backup')
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / 'new.dump'
            url = 'postgresql://user:secret@localhost/test'
            def fail(command, **kwargs):
                self.assertEqual(command, ['pg_dump', '--format=custom', '--no-owner', '--no-acl'])
                self.assertEqual(kwargs['env']['PGDATABASE'], url)
                self.assertNotIn('secret', repr(command))
                raise subprocess.CalledProcessError(1, command)
            with patch.object(mod.subprocess, 'run', side_effect=fail):
                with self.assertRaises(subprocess.CalledProcessError):
                    mod.run(['backup', '--database-url', url, '--output', str(output)])
            self.assertFalse(output.exists())

    def test_migration_plan_rejects_out_of_order(self):
        import hashlib
        mod = load('db_migrate')
        scripts = mod.files()
        with tempfile.TemporaryDirectory() as directory:
            next_script = Path(directory) / '0002_next.sql'
            next_script.write_text('SELECT 1;')
            with self.assertRaisesRegex(ValueError, 'out of order'):
                mod.plan({next_script.name: hashlib.sha256(next_script.read_bytes()).hexdigest()},
                         scripts + [next_script])

    def test_migration_sql_table_columns_indexes_and_enum_labels_match_orm(self):
        """Offline transcription check, not a substitute for PostgreSQL DDL execution."""
        import re
        import sys
        sys.path.insert(0, str(ROOT))
        from app.database.connection import Base
        import app.database.models  # noqa: F401
        from app.database.models import password_reset  # noqa: F401
        from sqlalchemy import Enum, UniqueConstraint
        # The baseline is immutable; newly added models belong in later versions.
        sql = '\n'.join(p.read_text() for p in load('db_migrate').files())
        ddl = dict(re.findall(r'CREATE TABLE (\w+)\s*\((.*?)\);', sql, re.S | re.I))
        self.assertEqual(set(ddl), set(Base.metadata.tables))
        for table in Base.metadata.sorted_tables:
            body = ddl[table.name]
            columns = dict(re.findall(r'(?:^|,)\s*(\w+)\s+([^,\n]+)', body))
            # Later ALTER TABLE migrations add columns without rewriting baseline.
            altered = dict(re.findall(rf'ALTER TABLE {table.name} ADD COLUMN (\w+)\s+([^;]+);', sql, re.I))
            columns.update(altered)
            self.assertEqual(set(columns), set(table.columns.keys()), table.name)
            for column in table.columns:
                fragment = columns[column.name].lower()
                self.assertEqual('not null' in fragment or 'primary key' in fragment,
                                 not column.nullable, f'{table.name}.{column.name}')
                if isinstance(column.type, Enum):
                    self.assertIn(column.type.name, fragment)
                for fk in column.foreign_keys:
                    self.assertIn(f'references {fk.column.table.name}({fk.column.name})', fragment)
                    self.assertIn(f'on delete {fk.ondelete.lower()}', fragment)
            for constraint in table.constraints:
                if isinstance(constraint, UniqueConstraint):
                    for col in constraint.columns:
                        self.assertIn('unique', columns[col.name].lower())
            for index in table.indexes:
                self.assertRegex(sql, rf'CREATE (?:UNIQUE )?INDEX {index.name} ON {table.name}\s*\(')
        for enum in (c.type for t in Base.metadata.tables.values() for c in t.columns if isinstance(c.type, Enum)):
            match = re.search(rf'CREATE TYPE {enum.name} AS ENUM\s*\((.*?)\);', sql, re.S)
            self.assertIsNotNone(match, enum.name)
            self.assertEqual(re.findall(r"'([^']+)'", match.group(1)), enum.enums)
