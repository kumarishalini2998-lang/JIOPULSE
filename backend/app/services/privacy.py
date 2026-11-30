"""Account privacy operations and explicit, bounded retention sweeps.

Timestamps in existing tables are naive UTC. Call sweep from a supervised job, not
from a request or web-worker startup. Nothing is purged until explicitly invoked.
"""
from datetime import datetime, timedelta

from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.database.models.audit import AuditLog
from app.database.models.complaint import Complaint
from app.database.models.community import CommunityReport
from app.database.models.diagnosis import Diagnosis
from app.database.models.network_test import NetworkTest
from app.database.models.password_reset import PasswordReset
from app.database.models.report import DiagnosticReport
from app.database.models.user import User, UserPreference

DEFAULT_RETENTION_DAYS = 90
# A fixed, separate lifespan for unlinked records. Individual account preferences
# cannot apply to rows with no owner (including legacy anonymous records).
UNOWNED_RETENTION_DAYS = 90
AUDIT_RETENTION_DAYS = 365


def delete_account(db: Session, user: User) -> None:
    """Erase owned data, including public contributions, in one transaction.

    Do not rely on database-specific ON DELETE behavior: old installations may not
    have FK enforcement enabled. Referencing third-party rows are retained but
    detached, and audit records are sanitized before deleting the principal.
    """
    uid = user.id
    db.query(PasswordReset).filter(PasswordReset.user_id == uid).delete(synchronize_session=False)
    # Clear review pointers before removing the reviewer even when FK enforcement is on.
    db.query(CommunityReport).filter(CommunityReport.reviewed_by == uid).update(
        {CommunityReport.reviewed_by: None}, synchronize_session=False
    )
    db.query(AuditLog).filter(AuditLog.user_id == uid).delete(synchronize_session=False)
    db.query(AuditLog).filter(AuditLog.entity_type == "user", AuditLog.entity_id == uid).delete(synchronize_session=False)
    for entity_type, model in (("network_test", NetworkTest), ("diagnosis", Diagnosis),
                               ("diagnostic_report", DiagnosticReport), ("community_report", CommunityReport),
                               ("complaint", Complaint)):
        db.query(AuditLog).filter(AuditLog.entity_type == entity_type, AuditLog.entity_id.in_(
            db.query(model.id).filter(model.user_id == uid)
        )).delete(synchronize_session=False)
    # Remove snapshots linked to owned tests/diagnoses before deleting those links.
    linked_reports = db.query(DiagnosticReport.id).filter(or_(
        DiagnosticReport.network_test_id.in_(db.query(NetworkTest.id).filter(NetworkTest.user_id == uid)),
        DiagnosticReport.diagnosis_id.in_(db.query(Diagnosis.id).filter(Diagnosis.user_id == uid)),
        DiagnosticReport.diagnosis_id.in_(db.query(Diagnosis.id).filter(Diagnosis.network_test_id.in_(
            db.query(NetworkTest.id).filter(NetworkTest.user_id == uid)))),
    ))
    db.query(AuditLog).filter(AuditLog.entity_type == "diagnostic_report",
        AuditLog.entity_id.in_(linked_reports)).delete(synchronize_session=False)
    db.query(AuditLog).filter(AuditLog.entity_type == "diagnosis",
        AuditLog.entity_id.in_(db.query(Diagnosis.id).filter(Diagnosis.network_test_id.in_(
            db.query(NetworkTest.id).filter(NetworkTest.user_id == uid))))).delete(synchronize_session=False)
    db.query(Complaint).filter(Complaint.user_id == uid).delete(synchronize_session=False)
    db.query(CommunityReport).filter(CommunityReport.user_id == uid).delete(synchronize_session=False)
    # Other users may hold snapshots of a linked test/diagnosis in legacy data.
    db.query(DiagnosticReport).filter(DiagnosticReport.id.in_(linked_reports)).delete(synchronize_session=False)
    db.query(DiagnosticReport).filter(DiagnosticReport.user_id == uid).delete(synchronize_session=False)
    # Diagnoses belonging to the tests must go first, including orphaned diagnoses.
    db.query(Diagnosis).filter(Diagnosis.network_test_id.in_(
        db.query(NetworkTest.id).filter(NetworkTest.user_id == uid)
    )).delete(synchronize_session=False)
    db.query(Diagnosis).filter(Diagnosis.user_id == uid).delete(synchronize_session=False)
    db.query(NetworkTest).filter(NetworkTest.user_id == uid).delete(synchronize_session=False)
    db.query(UserPreference).filter(UserPreference.user_id == uid).delete(synchronize_session=False)
    db.delete(user)
    db.commit()


def retention_counts(db: Session, now: datetime | None = None) -> dict[str, int]:
    """Counts for a retention dry run; no personal data or identifiers returned."""
    now = now or datetime.utcnow()
    # Prefer the effective per-user policy; no preference means default 90 days.
    owned = db.query(NetworkTest.id).outerjoin(
        UserPreference, UserPreference.user_id == NetworkTest.user_id
    ).filter(NetworkTest.user_id.is_not(None), NetworkTest.timestamp < now - timedelta(days=DEFAULT_RETENTION_DAYS),
             or_(UserPreference.id.is_(None), UserPreference.data_retention_days == DEFAULT_RETENTION_DAYS)).count()
    # A portable expression for user-specific thresholds (SQLite and PostgreSQL do
    # not share interval syntax): evaluate bounded policy choices independently.
    for days in (30, 60, 180, 365):
        owned += db.query(NetworkTest.id).join(
            UserPreference, UserPreference.user_id == NetworkTest.user_id
        ).filter(UserPreference.data_retention_days == days,
                 NetworkTest.timestamp < now - timedelta(days=days)).count()
    unowned = db.query(NetworkTest.id).filter(NetworkTest.user_id.is_(None),
                NetworkTest.timestamp < now - timedelta(days=UNOWNED_RETENTION_DAYS)).count()
    return {"owned_tests": owned, "unowned_tests": unowned}


def run_retention(db: Session, now: datetime | None = None, batch_size: int = 500) -> dict[str, int]:
    """Purge up to batch_size stale tests and their dependent snapshots atomically.

    Repeat until deleted_tests is zero. Other record families have independent
    fixed lifetimes; only records older than the cutoff are selected.
    """
    if not 1 <= batch_size <= 5000:
        raise ValueError("batch_size must be between 1 and 5000")
    now = now or datetime.utcnow()
    ids = []
    query = db.query(NetworkTest.id, NetworkTest.timestamp, NetworkTest.user_id,
                     UserPreference.data_retention_days).outerjoin(
        UserPreference, UserPreference.user_id == NetworkTest.user_id
    ).order_by(NetworkTest.timestamp.asc(), NetworkTest.id.asc())
    # Scan in pages so a large recent table does not materialize in memory.
    for test_id, timestamp, user_id, days in query.yield_per(500):
        policy = days if user_id is not None and days in (30, 60, 90, 180, 365) else DEFAULT_RETENTION_DAYS
        if timestamp < now - timedelta(days=policy):
            ids.append(test_id)
            if len(ids) >= batch_size:
                break
    if ids:
        # Saved diagnostic reports can reference both test and diagnosis; do not
        # preserve snapshots that contain data beyond their owner's retention.
        diagnosis_ids = db.query(Diagnosis.id).filter(Diagnosis.network_test_id.in_(ids))
        linked_reports = db.query(DiagnosticReport.id).filter(or_(
            DiagnosticReport.network_test_id.in_(ids), DiagnosticReport.diagnosis_id.in_(diagnosis_ids)))
        db.query(AuditLog).filter(AuditLog.entity_type == "diagnostic_report",
            AuditLog.entity_id.in_(linked_reports)).delete(synchronize_session=False)
        db.query(AuditLog).filter(AuditLog.entity_type == "diagnosis",
            AuditLog.entity_id.in_(diagnosis_ids)).delete(synchronize_session=False)
        db.query(AuditLog).filter(AuditLog.entity_type == "network_test",
            AuditLog.entity_id.in_(ids)).delete(synchronize_session=False)
        db.query(DiagnosticReport).filter(or_(DiagnosticReport.network_test_id.in_(ids),
            DiagnosticReport.diagnosis_id.in_(diagnosis_ids))).delete(synchronize_session=False)
        db.query(Diagnosis).filter(Diagnosis.network_test_id.in_(ids)).delete(synchronize_session=False)
        db.query(NetworkTest).filter(NetworkTest.id.in_(ids)).delete(synchronize_session=False)
    # This sweep keeps non-measurement data on a separate, documented clock.
    community = db.query(CommunityReport).filter(CommunityReport.created_at < now - timedelta(days=UNOWNED_RETENTION_DAYS)).delete(synchronize_session=False)
    complaints = db.query(Complaint).filter(Complaint.created_at < now - timedelta(days=AUDIT_RETENTION_DAYS)).delete(synchronize_session=False)
    standalone_reports = db.query(DiagnosticReport).filter(DiagnosticReport.generated_at < now - timedelta(days=DEFAULT_RETENTION_DAYS)).delete(synchronize_session=False)
    audits = db.query(AuditLog).filter(AuditLog.created_at < now - timedelta(days=AUDIT_RETENTION_DAYS)).delete(synchronize_session=False)
    resets = db.query(PasswordReset).filter(PasswordReset.expires_at < now).delete(synchronize_session=False)
    db.commit()
    return {"deleted_tests": len(ids), "deleted_community_reports": community,
            "deleted_complaints": complaints, "deleted_standalone_reports": standalone_reports,
            "deleted_audit_logs": audits, "deleted_expired_password_resets": resets}
