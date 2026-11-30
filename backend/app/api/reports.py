"""Diagnostic report API routes."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field, ConfigDict
import uuid

from app.services.mutation_throttle import throttle
from app.database.connection import get_db
from app.core.deps import get_current_user
from app.database.models.user import User
from app.database.models.network_test import NetworkTest, TestSource
from app.database.models.diagnosis import Diagnosis
from app.database.models.report import DiagnosticReport, ReportSource
from app.api.diagnosis import diagnosis_response

router = APIRouter()


class ReportGenerateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    network_test_id: str | None = None
    title: str | None = Field(default=None, max_length=255)


class ReportResponse(BaseModel):
    id: str
    title: str
    network_test_id: str | None
    diagnosis_id: str | None
    summary: dict | None
    test_results: dict | None
    diagnosis: dict | None
    recommendations: list
    source: str
    generated_at: str

    class Config:
        from_attributes = True


@router.post("/reports/generate", response_model=ReportResponse)
def generate_report(
    request: ReportGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Generate a comprehensive diagnostic report."""
    throttle("report-generate", str(current_user.id), limit=10, window=300)
    # Get the test
    if request.network_test_id:
        test = (
            db.query(NetworkTest)
            .filter(
                NetworkTest.id == request.network_test_id,
                NetworkTest.user_id == current_user.id,
            )
            .first()
        )
        if not test:
            raise HTTPException(status_code=404, detail="Network test not found")
    else:
        # Use latest test
        test = (
            db.query(NetworkTest)
            .filter(NetworkTest.user_id == current_user.id, NetworkTest.source == TestSource.REAL)
            .order_by(NetworkTest.timestamp.desc())
            .first()
        )
        if not test:
            raise HTTPException(
                status_code=400,
                detail="No network test available. Run a speed test first.",
            )

    # Get diagnosis for this test
    diagnosis = (
        db.query(Diagnosis)
        .filter(Diagnosis.network_test_id == test.id, Diagnosis.user_id == current_user.id)
        .order_by(Diagnosis.created_at.desc())
        .first()
    )

    title = request.title or f"Network Diagnostic Report - {test.timestamp.strftime('%Y-%m-%d %H:%M')}"

    summary = {
        "test_date": test.timestamp.isoformat(),
        "download_mbps": test.download_mbps,
        "upload_mbps": test.upload_mbps,
        "ping_ms": test.ping_ms,
        "jitter_ms": test.jitter_ms,
        "quality_score": test.quality_score,
        "quality_grade": test.quality_grade,
        "isp": test.isp_name or "Unknown",
    }

    if not diagnosis:
        from app.services.diagnosis_engine import diagnose_network
        from app.database.models.diagnosis import TestSource as DiagnosisSource
        result = diagnose_network(test.download_mbps, test.upload_mbps, test.ping_ms,
                                  test.jitter_ms, test.packet_loss_pct)
        diagnosis = Diagnosis(network_test_id=test.id, user_id=str(current_user.id),
                              condition=result["condition"], severity=result["severity"],
                              confidence=result["confidence"], evidence=result["evidence"],
                              explanations=result["explanations"],
                              recommendations=result["recommendations"],
                              source=DiagnosisSource(test.source.value))
        db.add(diagnosis)
        db.flush()
    diagnosis_data = diagnosis_response(diagnosis).model_dump()
    recommendations = diagnosis.recommendations or []

    report = DiagnosticReport(
        user_id=str(current_user.id),
        network_test_id=test.id,
        diagnosis_id=diagnosis.id,
        title=title,
        summary=summary,
        test_results={
            "download_mbps": test.download_mbps,
            "upload_mbps": test.upload_mbps,
            "ping_ms": test.ping_ms,
            "jitter_ms": test.jitter_ms,
            "packet_loss_pct": test.packet_loss_pct,
        },
        diagnosis=diagnosis_data,
        recommendations=recommendations,
        source=ReportSource.DEMO if test.source == TestSource.DEMO else ReportSource.REAL,
    )
    db.add(report)
    db.commit()
    db.refresh(report)

    return report_response(report)


def report_response(report: DiagnosticReport) -> ReportResponse:
    return ReportResponse(
        id=str(report.id),
        network_test_id=report.network_test_id,
        diagnosis_id=report.diagnosis_id,
        title=report.title,
        summary=report.summary,
        test_results=report.test_results,
        diagnosis=report.diagnosis,
        recommendations=report.recommendations,
        source=report.source,
        generated_at=report.generated_at.isoformat(),
    )


@router.get("/reports", response_model=list[ReportResponse])
def list_reports(
    limit: int = Query(50, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List the current user's diagnostic reports."""
    reports = (
        db.query(DiagnosticReport)
        .filter(DiagnosticReport.user_id == current_user.id)
        .order_by(DiagnosticReport.generated_at.desc())
        .limit(limit)
        .all()
    )
    return [report_response(r) for r in reports]


@router.get("/reports/{report_id}", response_model=ReportResponse)
def get_report(
    report_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get a specific diagnostic report."""
    report = (
        db.query(DiagnosticReport)
        .filter(DiagnosticReport.id == report_id)
        .first()
    )
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    if report.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")
    return report_response(report)
