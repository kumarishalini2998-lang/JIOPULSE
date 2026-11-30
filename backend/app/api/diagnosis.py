"""Diagnosis API routes."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from pydantic import BaseModel, ConfigDict
import uuid

from app.database.connection import get_db
from app.core.deps import get_current_user
from app.database.models.user import User
from app.database.models.network_test import NetworkTest
from app.database.models.diagnosis import Diagnosis, DiagnosisCondition, Severity, TestSource
from app.services.diagnosis_engine import diagnose_network

router = APIRouter()


class DiagnosisCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    network_test_id: str


class DiagnosisResponse(BaseModel):
    id: str
    network_test_id: str
    source: str
    all_conditions: list[str]
    condition: str
    severity: str
    confidence: float
    evidence: dict | None
    explanations: dict | None
    recommendations: list
    created_at: str

    class Config:
        from_attributes = True


@router.post("/diagnosis", response_model=DiagnosisResponse)
def create_diagnosis(
    request: DiagnosisCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Generate a diagnosis from a network test."""
    test = (
        db.query(NetworkTest)
        .filter(NetworkTest.id == request.network_test_id)
        .first()
    )
    if not test:
        raise HTTPException(status_code=404, detail="Network test not found")
    if test.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    result = diagnose_network(
        download=test.download_mbps,
        upload=test.upload_mbps,
        ping=test.ping_ms,
        jitter=test.jitter_ms,
        packet_loss=test.packet_loss_pct,
    )

    diagnosis = Diagnosis(
        network_test_id=test.id,
        user_id=str(current_user.id),
        condition=result["condition"],
        severity=result["severity"],
        confidence=result["confidence"],
        evidence=result["evidence"],
        explanations=result["explanations"],
        recommendations=result["recommendations"],
        source=TestSource(test.source.value),
    )
    db.add(diagnosis)
    db.commit()
    db.refresh(diagnosis)

    return diagnosis_response(diagnosis)


def enum_value(value):
    return value.value if hasattr(value, "value") else value


def diagnosis_response(diagnosis: Diagnosis) -> DiagnosisResponse:
    """One wire contract shared by creation, history, detail and reports."""
    return DiagnosisResponse(
        id=str(diagnosis.id),
        network_test_id=str(diagnosis.network_test_id),
        source=enum_value(diagnosis.source),
        all_conditions=diagnosis_conditions(diagnosis),
        condition=enum_value(diagnosis.condition),
        severity=diagnosis.severity,
        confidence=diagnosis.confidence,
        evidence=diagnosis.evidence,
        explanations=diagnosis.explanations,
        recommendations=diagnosis.recommendations,
        created_at=diagnosis.created_at.isoformat(),
    )


def diagnosis_conditions(diagnosis: Diagnosis) -> list[str]:
    """Reconstruct secondary conditions from persisted evidence (including older rows)."""
    evidence = diagnosis.evidence or {}
    conditions = [enum_value(diagnosis.condition)]
    for key, condition in (("ping", "high_latency"), ("jitter", "high_jitter"),
                           ("download", "low_download"), ("upload", "low_upload"),
                           ("stability", "unstable"), ("packet_loss", "unstable")):
        if evidence.get(key, {}).get("status") in ("high", "poor", "unstable") and condition not in conditions:
            conditions.append(condition)
    return conditions if enum_value(diagnosis.condition) != "normal" else ["normal"]


@router.get("/diagnosis/recent", response_model=list[DiagnosisResponse])
def list_recent_diagnoses(
    limit: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List recent diagnoses for the current user."""
    diagnoses = (
        db.query(Diagnosis)
        .filter(Diagnosis.user_id == current_user.id)
        .order_by(Diagnosis.created_at.desc())
        .limit(limit)
        .all()
    )
    return [diagnosis_response(d) for d in diagnoses]


@router.get("/diagnosis/{diagnosis_id}", response_model=DiagnosisResponse)
def get_diagnosis(
    diagnosis_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get a specific diagnosis by ID."""
    diagnosis = (
        db.query(Diagnosis)
        .filter(Diagnosis.id == diagnosis_id)
        .first()
    )
    if not diagnosis:
        raise HTTPException(status_code=404, detail="Diagnosis not found")
    if diagnosis.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")
    return diagnosis_response(diagnosis)
