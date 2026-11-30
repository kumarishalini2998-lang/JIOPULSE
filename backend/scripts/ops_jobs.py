"""Single-instance PostgreSQL retention and backup/restore drill jobs.

Run under an external supervisor on ONE host with a persistent private state directory.
The lock protects jobs on that host only; distributed schedulers must provide their
own exclusive lease. Restore targets must be pre-provisioned empty isolated DBs.
"""
import argparse
from contextlib import contextmanager
from datetime import datetime, timezone
import fcntl
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
from urllib.parse import urlsplit


def postgres_url(value):
    url = (value or '').replace('postgresql+psycopg://', 'postgresql://', 1).replace('postgresql+psycopg2://', 'postgresql://', 1)
    parsed = urlsplit(url)
    if parsed.scheme != 'postgresql' or not parsed.hostname or not parsed.path.strip('/'):
        raise ValueError('PostgreSQL URL with host and database required')
    return url, parsed


def assert_isolated(source, target):
    _, src = postgres_url(source)
    _, dst = postgres_url(target)
    if (src.hostname, src.port or 5432, src.path) == (dst.hostname, dst.port or 5432, dst.path):
        raise ValueError('Restore target must differ from source database')
    if not dst.path.strip('/').startswith('jiopulse_restore_'):
        raise ValueError('Restore database name must begin with jiopulse_restore_')
    if not dst.hostname.endswith('.restore.internal') and dst.hostname not in ('localhost', '127.0.0.1', '::1'):
        raise ValueError('Restore host must be localhost or a dedicated .restore.internal host')
    if src.hostname == dst.hostname and src.path == dst.path:
        raise ValueError('Restore database name must differ even if ports differ')


@contextmanager
def exclusive(state_dir, name):
    directory = Path(state_dir)
    if directory.is_symlink():
        raise ValueError('State directory must not be a symlink')
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    if directory.stat().st_mode & 0o077:
        raise ValueError('State directory must be private (mode 0700)')
    fd = os.open(directory / (name + '.lock'), os.O_CREAT | os.O_RDWR | getattr(os, 'O_NOFOLLOW', 0), 0o600)
    try:
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise ValueError('Job already running on this host') from None
        yield directory
    finally:
        os.close(fd)


def write_status(directory, name, result):
    # Atomic, aggregate-only status for monitoring; no URLs or row identifiers.
    path = directory / (name + '.json')
    temp = directory / (name + '.json.' + str(os.getpid()) + '.tmp')
    payload = {'job': name, 'finished_at': datetime.now(timezone.utc).isoformat(), **result}
    fd = os.open(temp, os.O_CREAT | os.O_EXCL | os.O_WRONLY | getattr(os, 'O_NOFOLLOW', 0), 0o600)
    try:
        with os.fdopen(fd, 'w') as stream:
            json.dump(payload, stream, sort_keys=True)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temp, path)
    finally:
        temp.unlink(missing_ok=True)
    print(json.dumps(payload, sort_keys=True))


def retention(batch_size, max_batches):
    from app.database.connection import SessionLocal
    from app.services.privacy import retention_counts, run_retention
    removed = 0
    for _ in range(max_batches):
        with SessionLocal() as db:
            result = run_retention(db, batch_size=batch_size)
        removed += result['deleted_tests']
        if result['deleted_tests'] < batch_size:
            break
    with SessionLocal() as db:
        backlog = retention_counts(db)
    return {'deleted_tests': removed, 'backlog': backlog, 'status': 'ok' if not any(backlog.values()) else 'backlog'}


def restore_drill(source_url, target_url, archive):
    assert_isolated(source_url, target_url)
    from sqlalchemy import text
    # The operator must provision an empty database and a restricted restore role.
    # Never use --clean/--create; refuse existing tables and non-public schemas.
    from sqlalchemy import create_engine
    target_engine = create_engine(target_url)
    try:
        with target_engine.connect() as conn:
            if conn.execute(text("SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'")).scalar_one():
                raise ValueError('Restore target is not empty')
            if conn.execute(text("SELECT count(*) FROM pg_namespace WHERE nspname NOT IN ('public','information_schema') AND nspname NOT LIKE 'pg_%'")).scalar_one():
                raise ValueError('Restore target contains custom schemas')
        env = os.environ.copy()
        env['PGDATABASE'] = target_url
        subprocess.run(['pg_restore', '--exit-on-error', '--single-transaction', '--no-owner', '--no-acl', str(archive)], check=True, env=env, stdout=subprocess.DEVNULL)
        with target_engine.connect() as conn:
            tables = conn.execute(text("SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'")).scalar_one()
            if tables == 0:
                raise ValueError('Restored database has no tables')
            # Read every restored table, not just the archive TOC. Live source
            # counts cannot be compared reliably while writes are in progress.
            names = [r[0] for r in conn.execute(text("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename"))]
            for name in names:
                quoted = '"' + name.replace('"', '""') + '"'
                conn.execute(text('SELECT count(*) FROM public.' + quoted)).scalar_one()
        return {'status': 'ok', 'tables_checked': len(names)}
    finally:
        target_engine.dispose()


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('job', choices=['retention', 'backup-restore'])
    parser.add_argument('--state-dir', required=True)
    parser.add_argument('--batch-size', type=int, default=500)
    parser.add_argument('--max-batches', type=int, default=100)
    parser.add_argument('--archive-dir')
    parser.add_argument('--restore-url', default=os.environ.get('RESTORE_DATABASE_URL'))
    args = parser.parse_args(argv)
    if not 1 <= args.batch_size <= 5000 or not 1 <= args.max_batches <= 10000:
        parser.error('Invalid batch or max-batches limit')
    try:
        with exclusive(args.state_dir, args.job) as directory:
            try:
                if args.job == 'retention':
                    result = retention(args.batch_size, args.max_batches)
                else:
                    source = os.environ.get('DATABASE_URL')
                    if not args.archive_dir or not args.restore_url:
                        raise ValueError('Archive directory and RESTORE_DATABASE_URL required')
                    assert_isolated(source, args.restore_url)
                    archive_dir = Path(args.archive_dir)
                    archive_dir.mkdir(mode=0o700, parents=True, exist_ok=True)
                    stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
                    archive = archive_dir / ('jiopulse-' + stamp + '.dump')
                    from scripts.db_backup import run
                    run(['backup', '--database-url', source, '--output', str(archive)])
                    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
                    result = restore_drill(source, args.restore_url, archive)
                    result.update({'archive_sha256': digest, 'archive_bytes': archive.stat().st_size})
                write_status(directory, args.job, result)
                return 0 if result['status'] == 'ok' else 2
            except Exception:
                write_status(directory, args.job, {'status': 'failed'})
                raise
    except (OSError, ValueError, subprocess.CalledProcessError, Exception) as exc:
        # Do not print exceptions: DB URLs from subprocess errors can include credentials.
        print(f'{args.job} failed; inspect restricted operator logs (error type: {type(exc).__name__})', file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
