#!/usr/bin/env python3
"""Read-only PostgreSQL schema gate; run after db_migrate.py status on staging.

This inspects actual PostgreSQL catalogs. SQLite and SQL-text-only checks cannot
establish whether PostgreSQL DDL executed or the deployed schema is compatible.
"""
import argparse
import os
import sys
from urllib.parse import urlsplit

from db_migrate import files, plan


def normalize_url(url):
    url = url.replace('postgresql+psycopg://', 'postgresql://', 1).replace('postgresql+psycopg2://', 'postgresql://', 1)
    parsed = urlsplit(url)
    if parsed.scheme != 'postgresql' or not parsed.hostname or not parsed.path.strip('/'):
        raise ValueError('PostgreSQL URL with host and database required; SQLite is unsupported')
    return url


def index_definition_matches(definition, index):
    """Compare ordinary btree index columns; PostgreSQL may quote reserved names."""
    import re

    if not definition or ('UNIQUE INDEX' in definition.upper()) != index.unique:
        return False
    match = re.search(r'\bUSING\s+btree\s*\(([^()]*)\)', definition, re.IGNORECASE)
    if match is None:
        return False
    actual = [column.strip().strip('"') for column in match.group(1).split(',')]
    expected = [column.name for column in index.columns]
    return actual == expected


def check(conn):
    """Inspect committed migration history and the live public schema without writes."""
    from sqlalchemy import Enum, UniqueConstraint
    from sqlalchemy.dialects import postgresql
    from app.database.connection import Base
    # Register all models so SQLAlchemy knows about the full schema.
    import app.database.models  # noqa: F401

    problems = []
    with conn.cursor() as cur:
        cur.execute('SELECT current_schema()')
        if cur.fetchone()[0] != 'public':
            return ['current_schema must be public']
        cur.execute("SELECT to_regclass('public.schema_migrations')")
        if cur.fetchone()[0] is None:
            return ['public.schema_migrations is missing; migrations not verified']
        cur.execute('SELECT name, sha256 FROM public.schema_migrations ORDER BY applied_at, name')
        rows = cur.fetchall()
        if len(rows) != len({row[0] for row in rows}):
            return ['duplicate migration history entries']
        try:
            pending = plan(dict(rows), files())
        except ValueError as exc:
            return [str(exc)]
        if pending:
            problems.append('pending migrations: ' + ', '.join(p.name for p in pending))
        cur.execute("SELECT table_name, column_name, data_type, udt_name, is_nullable, character_maximum_length "
                    "FROM information_schema.columns WHERE table_schema = 'public'")
        columns = {(t, c): (dtype, udt, nullable, length) for t, c, dtype, udt, nullable, length in cur.fetchall()}
        cur.execute("SELECT tablename, indexname, indexdef FROM pg_indexes WHERE schemaname = 'public'")
        indexes = {(table, name): definition for table, name, definition in cur.fetchall()}
        cur.execute("SELECT t.typname, e.enumlabel FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace "
                    "JOIN pg_enum e ON e.enumtypid = t.oid WHERE n.nspname = 'public' ORDER BY t.typname, e.enumsortorder")
        labels = {}
        for name, label in cur.fetchall():
            labels.setdefault(name, []).append(label)
        cur.execute("SELECT tc.table_name, kcu.column_name, ccu.table_name, ccu.column_name, rc.delete_rule "
                    "FROM information_schema.table_constraints tc "
                    "JOIN information_schema.key_column_usage kcu ON kcu.constraint_catalog = tc.constraint_catalog "
                    "AND kcu.constraint_schema = tc.constraint_schema AND kcu.constraint_name = tc.constraint_name "
                    "JOIN information_schema.referential_constraints rc ON rc.constraint_catalog = tc.constraint_catalog "
                    "AND rc.constraint_schema = tc.constraint_schema AND rc.constraint_name = tc.constraint_name "
                    "JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_catalog = rc.unique_constraint_catalog "
                    "AND ccu.constraint_schema = rc.unique_constraint_schema AND ccu.constraint_name = rc.unique_constraint_name "
                    "WHERE tc.table_schema = 'public' AND tc.constraint_type = 'FOREIGN KEY'")
        fks = set(cur.fetchall())

    for table in Base.metadata.tables.values():
        actual = {c: value for (t, c), value in columns.items() if t == table.name}
        if not actual:
            problems.append(f'missing table: {table.name}')
            continue
        for column in table.columns:
            name = f'{table.name}.{column.name}'
            if column.name not in actual:
                problems.append(f'missing column: {name}')
                continue
            dtype, udt, nullable, length = actual[column.name]
            expected_type = column.type.compile(dialect=postgresql.dialect()).lower()
            # PostgreSQL information_schema uses a normalized type name for simple types.
            type_map = {'integer': 'integer', 'boolean': 'boolean', 'timestamp without time zone': 'timestamp without time zone',
                        'double precision': 'double precision', 'json': 'json', 'text': 'text'}
            if isinstance(column.type, Enum):
                if udt != column.type.name or labels.get(udt) != column.type.enums:
                    problems.append(f'enum mismatch: {name}')
            elif expected_type.startswith('varchar('):
                if dtype != 'character varying' or length != column.type.length:
                    problems.append(f'type mismatch: {name}')
            elif dtype != type_map.get(expected_type, expected_type):
                problems.append(f'type mismatch: {name}')
            if (nullable == 'YES') != column.nullable:
                problems.append(f'nullability mismatch: {name}')
            for fk in column.foreign_keys:
                target = fk.column
                if (table.name, column.name, target.table.name, target.name, fk.ondelete.upper()) not in fks:
                    problems.append(f'foreign key mismatch: {name}')
        for index in table.indexes:
            definition = indexes.get((table.name, index.name), '')
            if not index_definition_matches(definition, index):
                problems.append(f'missing or mismatched index: {index.name}')
        for constraint in table.constraints:
            if isinstance(constraint, UniqueConstraint):
                target = tuple(col.name for col in constraint.columns)
                if not any('UNIQUE INDEX' in definition and
                           '(' + ', '.join(target) + ')' in definition for (t, _), definition in indexes.items() if t == table.name):
                    problems.append(f'missing unique constraint: {table.name}({", ".join(target)})')
    return problems


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--database-url', default=os.environ.get('DATABASE_URL'))
    args = parser.parse_args(argv)
    try:
        url = normalize_url(args.database_url or '')
    except ValueError as exc:
        parser.error(str(exc))
    import psycopg
    try:
        with psycopg.connect(url, options='-c default_transaction_read_only=on') as conn:
            problems = check(conn)
            conn.rollback()
    except (psycopg.Error, ValueError) as exc:
        print(f'Schema check failed: {exc}', file=sys.stderr)
        return 2
    if problems:
        for problem in problems:
            print('BLOCKED: ' + problem, file=sys.stderr)
        return 1
    print('PostgreSQL migration history and mapped schema verified; this is not a full security or data audit.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
