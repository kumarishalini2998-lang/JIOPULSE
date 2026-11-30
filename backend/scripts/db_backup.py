#!/usr/bin/env python3
"""Safely invoke pg_dump (custom format) or verify a local archive with pg_restore."""
import argparse
import os
from pathlib import Path
import subprocess
import sys
from urllib.parse import urlsplit


def run(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    backup = sub.add_parser("backup")
    backup.add_argument("--database-url", default=os.environ.get("DATABASE_URL"))
    backup.add_argument("--output", required=True)
    verify = sub.add_parser("verify")
    verify.add_argument("--archive", required=True)
    args = parser.parse_args(argv)
    if args.command == "verify":
        path = Path(args.archive)
        if not path.is_file():
            parser.error("Archive not found")
        subprocess.run(["pg_restore", "--list", str(path)], check=True, stdout=subprocess.DEVNULL)
        print("Archive TOC parsed; full restoration NOT tested")
        return 0
    if not args.database_url:
        parser.error("DATABASE_URL or --database-url required")
    url = args.database_url.replace("postgresql+psycopg://", "postgresql://", 1).replace("postgresql+psycopg2://", "postgresql://", 1)
    parsed = urlsplit(url)
    if parsed.scheme != "postgresql" or not parsed.hostname or not parsed.path.strip("/"):
        parser.error("PostgreSQL URL with host and database required")
    path = Path(args.output).absolute()  # Do not resolve: preserve the final symlink for O_EXCL.
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    # O_EXCL refuses existing files and symlinks; O_NOFOLLOW documents the intent.
    flags = os.O_CREAT | os.O_EXCL | os.O_WRONLY | getattr(os, "O_NOFOLLOW", 0)
    fd = os.open(path, flags, 0o600)
    try:
        with os.fdopen(fd, "wb") as destination:
            # Do not expose credentials in argv/process listings. pg_dump consumes the URI via env.
            env = os.environ.copy()
            env["PGDATABASE"] = url
            subprocess.run(["pg_dump", "--format=custom", "--no-owner", "--no-acl"],
                           stdout=destination, check=True, env=env)
        if path.stat().st_size == 0:
            raise RuntimeError("Empty archive")
        subprocess.run(["pg_restore", "--list", str(path)], check=True, stdout=subprocess.DEVNULL)
    except Exception:
        path.unlink(missing_ok=True)  # remove incomplete archive
        raise
    print(f"Backup created and TOC parsed: {path} ({path.stat().st_size} bytes); restore NOT tested")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(run())
    except (OSError, RuntimeError, subprocess.CalledProcessError) as exc:
        print(f"Backup failed: {exc}", file=sys.stderr)
        sys.exit(1)
