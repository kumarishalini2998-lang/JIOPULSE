"""Network test API routes."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from pydantic import BaseModel, Field, ConfigDict, field_validator
import math
from datetime import datetime
import uuid

from app.services.mutation_throttle import throttle
from app.database.connection import get_db
from app.core.deps import get_current_user
from app.database.models.user import User
from app.database.models.network_test import NetworkTest, TestSource
from app.services.quality_score import calculate_quality_score

router = APIRouter()


class NetworkTestCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    download_mbps: float = Field(ge=0, le=100000, allow_inf_nan=False)
    upload_mbps: float = Field(ge=0, le=100000, allow_inf_nan=False)
    ping_ms: float = Field(ge=0, le=600000, allow_inf_nan=False)
    jitter_ms: float = Field(ge=0, le=600000, allow_inf_nan=False)
    packet_loss_pct: float | None = Field(None, ge=0, le=100, allow_inf_nan=False)
    isp_name: str | None = Field(None, max_length=120)
    # Never accept a client-asserted IP; it is easy to spoof and unnecessary here.
    connection_type: str | None = Field(None, max_length=60)
    server_region: str | None = Field(None, max_length=120)
    download_samples: list[float] | None = Field(None, max_length=100)
    upload_samples: list[float] | None = Field(None, max_length=100)
    ping_samples: list[float] | None = Field(None, max_length=100)
    # Provenance is assigned by the server; clients cannot create demo-labelled rows.

    @field_validator("download_samples", "upload_samples", "ping_samples")
    @classmethod
    def finite_samples(cls, samples: list[float] | None) -> list[float] | None:
        if samples is not None and any(not math.isfinite(value) or value < 0 for value in samples):
            raise ValueError("Samples must be finite and non-negative")
        return samples


class NetworkTestResponse(BaseModel):
    id: str
    timestamp: str
    download_mbps: float
    upload_mbps: float
    ping_ms: float
    jitter_ms: float
    packet_loss_pct: float | None
    isp_name: str | None
    connection_type: str | None
    quality_score: float | None
    quality_grade: str | None
    source: str

    class Config:
        from_attributes = True


@router.post("/network-tests", response_model=NetworkTestResponse)
def create_test(
    test: NetworkTestCreate,
    current_user: User | None = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Save a self-reported browser measurement (server cannot verify transfer metrics)."""
    throttle("network-test", str(current_user.id), limit=30, window=300)
    quality = calculate_quality_score(
        test.download_mbps, test.upload_mbps, test.ping_ms, test.jitter_ms
    )

    db_test = NetworkTest(
        user_id=str(current_user.id) if current_user else None,
        download_mbps=test.download_mbps,
        upload_mbps=test.upload_mbps,
        ping_ms=test.ping_ms,
        jitter_ms=test.jitter_ms,
        packet_loss_pct=test.packet_loss_pct,
        isp_name=test.isp_name,
        connection_type=test.connection_type,
        server_region=test.server_region,
        quality_score=quality["score"],
        quality_grade=quality["grade"],
        source=TestSource.REAL,
        download_samples=test.download_samples,
        upload_samples=test.upload_samples,
        ping_samples=test.ping_samples,
    )
    db.add(db_test)
    db.commit()
    db.refresh(db_test)

    return test_response(db_test)


def test_response(test: NetworkTest) -> NetworkTestResponse:
    return NetworkTestResponse(
        id=str(test.id), timestamp=test.timestamp.isoformat(),
        download_mbps=test.download_mbps, upload_mbps=test.upload_mbps,
        ping_ms=test.ping_ms, jitter_ms=test.jitter_ms,
        packet_loss_pct=test.packet_loss_pct, isp_name=test.isp_name,
        connection_type=test.connection_type, quality_score=test.quality_score,
        quality_grade=test.quality_grade, source=test.source.value,
    )


@router.get("/network-tests", response_model=list[NetworkTestResponse])
def list_tests(
    limit: int = Query(50, ge=1, le=500),
    source: TestSource | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List the current user's network tests."""
    query = db.query(NetworkTest).filter(NetworkTest.user_id == current_user.id)
    if source:
        query = query.filter(NetworkTest.source == source)
    query = query.order_by(NetworkTest.timestamp.desc()).limit(limit)
    tests = query.all()
    return [test_response(t) for t in tests]


@router.get("/network-tests/latest", response_model=NetworkTestResponse | None)
def get_latest_test(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get the most recent network test for the current user."""
    test = (
        db.query(NetworkTest)
        .filter(NetworkTest.user_id == current_user.id)
        .order_by(NetworkTest.timestamp.desc())
        .first()
    )
    if not test:
        return None
    return test_response(test)


@router.get("/network-tests/{test_id}", response_model=NetworkTestResponse)
def get_test(
    test_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get a specific network test by ID."""
    test = db.query(NetworkTest).filter(NetworkTest.id == test_id).first()
    if not test:
        raise HTTPException(status_code=404, detail="Test not found")
    if test.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")
    return test_response(test)
