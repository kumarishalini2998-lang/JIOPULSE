"""Admin API routes - issue intelligence dashboard."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field, ConfigDict

from app.database.connection import get_db
from app.core.deps import get_current_admin
from app.database.models.user import User
from app.database.models.community import CommunityReport, ReportStatus
from app.database.models.audit import AuditLog
from app.database.models.complaint import Complaint, ComplaintStatus

router = APIRouter()


class ReportModeration(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: str


@router.get("/admin/reports")
def get_all_reports(
    status_filter: ReportStatus | None = None,
    limit: int = Query(100, ge=1, le=500),
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Admin: get all community reports."""
    query = db.query(CommunityReport)
    if status_filter:
        query = query.filter(CommunityReport.status == ReportStatus(status_filter))
    reports = query.order_by(CommunityReport.created_at.desc()).limit(limit).all()
    return [
        {
            "id": str(r.id),
            "latitude": r.latitude,
            "longitude": r.longitude,
            "issue_type": r.issue_type,
            "severity": r.severity,
            "description": r.description,
            "status": r.status.value,
            "is_demo": r.is_demo,
            "created_at": r.created_at.isoformat(),
            "user_id": str(r.user_id) if r.user_id else None,
            "reviewed_at": r.reviewed_at.isoformat() if r.reviewed_at else None,
            "reviewed_by": r.reviewed_by,
        }
        for r in reports
    ]


@router.put("/admin/reports/{report_id}")
def moderate_report(
    report_id: str,
    moderation: ReportModeration,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Admin: approve/reject/resolve a community report."""
    report = (
        db.query(CommunityReport)
        .filter(CommunityReport.id == report_id)
        .first()
    )
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    if moderation.status not in [s.value for s in ReportStatus]:
        raise HTTPException(status_code=400, detail="Invalid status")

    from datetime import datetime
    report.status = ReportStatus(moderation.status)
    report.reviewed_at = datetime.utcnow()
    report.reviewed_by = admin.id
    db.add(AuditLog(user_id=admin.id, action="moderate_report", entity_type="community_report",
                    entity_id=report.id, meta_data={"status": report.status.value}))
    db.commit()
    db.refresh(report)

    return {
        "id": str(report.id),
        "status": report.status.value,
        "reviewed_at": report.reviewed_at.isoformat(),
    }


@router.get("/admin/stats")
def get_admin_stats(admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    """Admin: get platform statistics."""
    from sqlalchemy import func
    from app.database.models.network_test import NetworkTest, TestSource
    from app.database.models.user import User as UserModel

    total_reports = db.query(CommunityReport).count()
    pending_reports = (
        db.query(CommunityReport)
        .filter(CommunityReport.status == ReportStatus.PENDING)
        .count()
    )
    total_users = db.query(UserModel).count()
    total_tests = db.query(NetworkTest).filter(NetworkTest.source == TestSource.REAL).count()

    by_issue_type = (
        db.query(CommunityReport.issue_type, func.count(CommunityReport.id))
        .group_by(CommunityReport.issue_type)
        .all()
    )

    return {
        "total_reports": total_reports,
        "pending_reports": pending_reports,
        "total_users": total_users,
        "total_tests": total_tests,
        "reports_by_type": {issue_type.value: count for issue_type, count in by_issue_type},
    }


@router.get("/admin/users")
def get_users(limit: int = Query(100, ge=1, le=500), admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    """Admin: list all users."""
    users = db.query(User).order_by(User.created_at.desc()).limit(limit).all()
    return [
        {
            "id": str(u.id),
            "email": u.email,
            "full_name": u.full_name,
            "role": u.role,
            "is_active": u.is_active,
            "created_at": u.created_at.isoformat(),
            "last_login": u.last_login.isoformat() if u.last_login else None,
        }
        for u in users
    ]


class CaseUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: ComplaintStatus
    internal_notes: str | None = Field(default=None, max_length=2000)


def case_response(case: Complaint) -> dict:
    return {"id": case.id, "user_id": case.user_id, "reference_number": case.reference_number,
            "status": case.status.value, "issue_description": case.issue_description,
            "internal_notes": case.internal_notes, "created_at": case.created_at.isoformat(),
            "updated_at": case.updated_at.isoformat()}


@router.get("/admin/cases")
def list_cases(status_filter: ComplaintStatus | None = None, limit: int = Query(100, ge=1, le=500),
               admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    query = db.query(Complaint)
    if status_filter:
        query = query.filter(Complaint.status == status_filter)
    return [case_response(c) for c in query.order_by(Complaint.created_at.desc(), Complaint.id.desc()).limit(limit).all()]


@router.put("/admin/cases/{case_id}")
def update_case(case_id: str, request: CaseUpdate, admin: User = Depends(get_current_admin),
                db: Session = Depends(get_db)):
    from datetime import datetime
    case = db.query(Complaint).filter(Complaint.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    case.status = request.status
    if "internal_notes" in request.model_fields_set:
        case.internal_notes = request.internal_notes
    case.updated_at = datetime.utcnow()
    db.add(AuditLog(user_id=admin.id, action="update_case", entity_type="complaint",
                    entity_id=case.id, meta_data={"status": case.status.value}))
    db.commit()
    db.refresh(case)
    return case_response(case)
