"""Run from backend/: python -m scripts.retention_sweep [--dry-run] [--batch-size 500].

Schedule externally with a singleton lock; no startup/background worker is installed.
"""
import argparse
import json
from app.database.connection import SessionLocal
from app.services.privacy import retention_counts, run_retention


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dry-run', action='store_true')
    parser.add_argument('--batch-size', type=int, default=500)
    args = parser.parse_args()
    if not 1 <= args.batch_size <= 5000:
        parser.error('batch-size must be between 1 and 5000')
    with SessionLocal() as db:
        result = retention_counts(db) if args.dry_run else run_retention(db, batch_size=args.batch_size)
    print(json.dumps(result, sort_keys=True))


if __name__ == '__main__':
    main()
