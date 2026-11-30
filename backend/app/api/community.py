"""Community report API routes."""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, and_
from pydantic import BaseModel, Field, ConfigDict

from app.services.mutation_throttle import throttle
from app.database.connection import get_db
from app.core.deps import get_current_user
from app.database.models.user import User
from app.database.models.community import CommunityReport, IssueType, ReportSeverity, ReportStatus

router = APIRouter()


def _round_coord(value: float) -> float:
    """Round coordinate to 0.01° for privacy (~1.1km)."""
    return round(value, 2)


def _geo_cell(lat: float, lng: float) -> str:
    """Create a coarse geo-cell identifier."""
    return f"{_round_coord(lat)}_{_round_coord(lng)}"


class ReportCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    latitude: float = Field(ge=-90, le=90, allow_inf_nan=False)
    longitude: float = Field(ge=-180, le=180, allow_inf_nan=False)
    issue_type: IssueType
    severity: ReportSeverity
    description: str | None = Field(default=None, max_length=500)


class ReportResponse(BaseModel):
    id: str
    latitude: float
    longitude: float
    issue_type: str
    severity: str
    description: str | None
    status: str
    is_demo: bool
    created_at: str

    class Config:
        from_attributes = True


@router.post("/community/reports", response_model=ReportResponse)
def create_report(
    report: ReportCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Submit a community network issue report."""
    throttle("community-report", str(current_user.id), limit=10, window=300)
    lat = _round_coord(report.latitude)
    lng = _round_coord(report.longitude)

    db_report = CommunityReport(
        user_id=str(current_user.id),
        latitude=lat,
        longitude=lng,
        geo_cell=_geo_cell(lat, lng),
        issue_type=report.issue_type,
        severity=report.severity,
        description=report.description,
        status=ReportStatus.PENDING,
        is_demo=False,
    )
    db.add(db_report)
    db.commit()
    db.refresh(db_report)

    return ReportResponse(
        id=str(db_report.id),
        latitude=db_report.latitude,
        longitude=db_report.longitude,
        issue_type=db_report.issue_type,
        severity=db_report.severity,
        description=db_report.description,
        status=db_report.status.value,
        is_demo=db_report.is_demo,
        created_at=db_report.created_at.isoformat(),
    )


@router.get("/community/reports", response_model=list[ReportResponse])
def list_reports(
    issue_type: IssueType | None = None,
    severity: ReportSeverity | None = None,
    include_demo: bool = False,
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    """List community reports (approved + demo only)."""
    query = db.query(CommunityReport).filter(
        and_(
            CommunityReport.status.in_([ReportStatus.APPROVED, ReportStatus.RESOLVED]),
        )
    )
    if not include_demo:
        query = query.filter(CommunityReport.is_demo.is_(False))
    if issue_type:
        query = query.filter(CommunityReport.issue_type == issue_type)
    if severity:
        query = query.filter(CommunityReport.severity == severity)

    reports = query.order_by(CommunityReport.created_at.desc()).limit(limit).all()
    return [
        ReportResponse(
            id=str(r.id),
            latitude=r.latitude,
            longitude=r.longitude,
            issue_type=r.issue_type,
            severity=r.severity,
            description=r.description,
            status=r.status.value,
            is_demo=r.is_demo,
            created_at=r.created_at.isoformat(),
        )
        for r in reports
    ]


@router.get("/community/clusters")
def get_clusters(
    db: Session = Depends(get_db),
):
    """Get aggregated issue clusters (suppressed if < 3 reports per cell)."""
    rows = (
        db.query(
            CommunityReport.geo_cell,
            func.count(CommunityReport.id).label("count"),
            func.avg(CommunityReport.latitude).label("lat"),
            func.avg(CommunityReport.longitude).label("lng"),
        )
        .filter(
            CommunityReport.status.in_([ReportStatus.APPROVED, ReportStatus.RESOLVED]),
            CommunityReport.is_demo.is_(False),
            CommunityReport.geo_cell.isnot(None),
        )
        .group_by(CommunityReport.geo_cell)
        .all()
    )

    clusters = []
    for row in rows:
        if row.count >= 3:  # Suppress low-count clusters
            clusters.append(
                {
                    "geo_cell": row.geo_cell,
                    "count": row.count,
                    "latitude": float(row.lat),
                    "longitude": float(row.lng),
                }
            )
    return clusters


@router.get("/community/stats")
def get_community_stats(
    db: Session = Depends(get_db),
):
    """Get overall community statistics."""
    total = db.query(CommunityReport).filter(
        CommunityReport.status.in_([ReportStatus.APPROVED, ReportStatus.RESOLVED]),
        CommunityReport.is_demo.is_(False),
    ).count()
    by_type = (
        db.query(
            CommunityReport.issue_type,
            func.count(CommunityReport.id).label("cnt"),
        )
        .filter(CommunityReport.status.in_([ReportStatus.APPROVED, ReportStatus.RESOLVED]), CommunityReport.is_demo.is_(False))
        .group_by(CommunityReport.issue_type)
        .all()
    )
    by_severity = (
        db.query(
            CommunityReport.severity,
            func.count(CommunityReport.id).label("cnt"),
        )
        .filter(CommunityReport.status.in_([ReportStatus.APPROVED, ReportStatus.RESOLVED]), CommunityReport.is_demo.is_(False))
        .group_by(CommunityReport.severity)
        .all()
    )
    return {
        "total_reports": total,
        "by_type": {getattr(r.issue_type, "value", str(r.issue_type)): int(r.cnt) for r in by_type},
        "by_severity": {getattr(r.severity, "value", str(r.severity)): int(r.cnt) for r in by_severity},
    }
