"""Exit nonzero for missing/stale operational jobs or retention backlog.

Run every 5-15 minutes from a monitoring host with read-only access to the
private status directory. A failed job status alerts immediately.
"""
import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import sys


def check(state_dir, retention_hours=26, backup_hours=168):
    now = datetime.now(timezone.utc)
    failures = []
    for name, hours in (('retention', retention_hours), ('backup-restore', backup_hours)):
        path = Path(state_dir) / (name + '.json')
        try:
            record = json.loads(path.read_text())
            finished = datetime.fromisoformat(record['finished_at'])
            if finished.tzinfo is None or finished > now or (now - finished).total_seconds() > hours * 3600:
                failures.append(name + ': missing, future or stale completion')
            if record.get('status') != 'ok':
                failures.append(name + ': failed or backlog')
            if name == 'retention' and any(record.get('backlog', {}).values()):
                failures.append(name + ': nonzero backlog')
        except (OSError, ValueError, KeyError, TypeError):
            failures.append(name + ': unreadable or absent status')
    return failures


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--state-dir', required=True)
    parser.add_argument('--retention-hours', type=int, default=26)
    parser.add_argument('--backup-hours', type=int, default=168)
    args = parser.parse_args(argv)
    if args.retention_hours < 1 or args.backup_hours < 1:
        parser.error('Hours must be positive')
    problems = check(args.state_dir, args.retention_hours, args.backup_hours)
    print(json.dumps({'status': 'alert' if problems else 'ok', 'problems': problems}))
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
