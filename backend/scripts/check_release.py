"""Read-only release gate for known demo accounts and packaged credentials.

Usage: python3 scripts/check_release.py --database /absolute/path/to/database.db
Never removes accounts or mutates the database.
"""
import argparse
import os
import sqlite3
import sys

KNOWN_DEMO_EMAILS = ("admin@jiopulse.com", "demo@jiopulse.com")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database", required=True, help="existing SQLite database path to audit")
    args = parser.parse_args()
    path = os.path.abspath(args.database)
    if not os.path.isfile(path):
        parser.error("database file does not exist; no new database was created")
    try:
        with sqlite3.connect(f"file:{path}?mode=ro", uri=True) as db:
            rows = db.execute(
                "SELECT email, role, is_active FROM users WHERE lower(email) IN (?, ?) ORDER BY email",
                KNOWN_DEMO_EMAILS,
            ).fetchall()
    except sqlite3.Error as error:
        print(f"Database audit failed: {error}", file=sys.stderr)
        return 2
    if rows:
        print("BLOCKED: known demo identities exist in this database; do not deploy it.", file=sys.stderr)
        for email, role, active in rows:
            print(f"- {email}: role={role}, active={bool(active)}", file=sys.stderr)
        return 1
    print("No known demo identities found. This is not a complete security audit.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
