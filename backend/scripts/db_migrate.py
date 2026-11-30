#!/usr/bin/env python3
"""Conservative, versioned PostgreSQL migration runner (no app imports)."""
import argparse
import hashlib
import os
from pathlib import Path
import sys
from urllib.parse import urlsplit

MIGRATIONS = Path(__file__).resolve().parents[1] / "migrations" / "versions"
LOCK_KEY = 74021031


def files():
    result = sorted(MIGRATIONS.glob("[0-9][0-9][0-9][0-9]_*.sql"))
    if not result or len({p.name[:4] for p in result}) != len(result):
        raise ValueError("No migrations or duplicate migration versions")
    return result


def plan(applied, scripts):
    names = [p.name for p in scripts]
    known = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in scripts}
    if len(applied) > len(names) or list(applied) != names[:len(applied)]:
        raise ValueError("Database migration history is unknown, missing, or out of order")
    for name, digest in applied.items():
        if known[name] != digest:
            raise ValueError(f"Migration checksum mismatch: {name}")
    return scripts[len(applied):]


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["status", "apply"])
    parser.add_argument("--database-url", default=os.environ.get("DATABASE_URL"))
    parser.add_argument("--confirm", action="store_true", help="Explicit opt-in for schema writes")
    args = parser.parse_args(argv)
    if not args.database_url:
        parser.error("DATABASE_URL or --database-url required")
    url = args.database_url.replace("postgresql+psycopg://", "postgresql://", 1).replace("postgresql+psycopg2://", "postgresql://", 1)
    parsed = urlsplit(url)
    if parsed.scheme != "postgresql" or not parsed.hostname or not parsed.path.strip("/"):
        parser.error("PostgreSQL URL with host and database required; SQLite is unsupported")
    if args.command == "apply" and not args.confirm:
        parser.error("apply requires --confirm (take and verify backup first)")
    try:
        import psycopg
    except ImportError:
        parser.error("Install psycopg 3 separately (pip install 'psycopg[binary]')")
    scripts = files()
    # pg_advisory_xact_lock is released on commit/rollback and cannot leak on error.
    # A write preflight protects even a tracked DB from an unexpected search_path.
    with psycopg.connect(url) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT pg_advisory_xact_lock(%s)", (LOCK_KEY,))
            cur.execute("SELECT current_schema()")
            if cur.fetchone()[0] != "public":
                raise ValueError("current_schema must be public; refuse ambiguous migration target")
            cur.execute("SELECT to_regclass('public.schema_migrations')")
            exists = cur.fetchone()[0] is not None
            if exists:
                cur.execute("SELECT name, sha256 FROM public.schema_migrations ORDER BY applied_at, name")
                applied = dict(cur.fetchall())
            else:
                applied = {}
            pending = plan(applied, scripts)
            expected = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in pending}
            if args.command == "status":
                print(f"Applied: {len(applied)}; pending: {len(pending)}")
                for p in pending:
                    print(p.name)
                conn.rollback()  # no writes, even when table absent
                return 0
            if not exists:
                cur.execute("SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'")
                if cur.fetchone()[0]:
                    raise ValueError("Untracked existing tables: refuse automatic baseline; use reviewed manual adoption")
                cur.execute("SELECT count(*) FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace WHERE n.nspname = 'public' AND t.typtype = 'e'")
                if cur.fetchone()[0]:
                    raise ValueError("Untracked existing enum types: refuse automatic baseline")
                cur.execute("CREATE TABLE public.schema_migrations (name text PRIMARY KEY, sha256 char(64) NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())")
            for p in pending:
                # Reject concurrent/local edits between plan and execution, and record exactly executed bytes.
                data = p.read_bytes()
                if hashlib.sha256(data).hexdigest() != expected[p.name]:
                    raise ValueError(f"Migration changed while being applied: {p.name}")
                cur.execute(data.decode("utf-8"))
                cur.execute("INSERT INTO public.schema_migrations (name, sha256) VALUES (%s, %s)", (p.name, hashlib.sha256(data).hexdigest()))
            conn.commit()
            print(f"Applied: {len(applied)}; newly applied: {len(pending)}")
            for p in pending:
                print(p.name)
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ValueError, OSError) as exc:
        print(f"Migration refused: {exc}", file=sys.stderr)
        sys.exit(1)
