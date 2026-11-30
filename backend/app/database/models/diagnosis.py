"""Diagnosis models."""
from __future__ import annotations

from typing import TYPE_CHECKING

import uuid
from datetime import datetime
from sqlalchemy import String, Double, DateTime, ForeignKey, JSON, Enum as SQLEnum

from sqlalchemy.orm import Mapped, mapped_column, relationship
import enum
from app.database.connection import Base

if TYPE_CHECKING:
    from app.database.models.network_test import NetworkTest
    from app.database.models.user import User


class TestSource(str, enum.Enum):
    REAL = "real"
    DEMO = "demo"


class DiagnosisCondition(str, enum.Enum):
    HIGH_LATENCY = "high_latency"
    UNSTABLE = "unstable"
    HIGH_JITTER = "high_jitter"
    LOW_DOWNLOAD = "low_download"
    LOW_UPLOAD = "low_upload"
    CONGESTION_POSSIBLE = "congestion_possible"
    NORMAL = "normal"


class Severity(str, enum.Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class Diagnosis(Base):
    __tablename__ = "diagnoses"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    network_test_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("network_tests.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    condition: Mapped[str] = mapped_column(
        SQLEnum(DiagnosisCondition), nullable=False
    )
    severity: Mapped[str] = mapped_column(
        SQLEnum(Severity), nullable=False
    )
    confidence: Mapped[float] = mapped_column(Double, nullable=False)

    # Detailed analysis
    evidence: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    explanations: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    recommendations: Mapped[list] = mapped_column(JSON, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    # Data integrity
    source: Mapped[str] = mapped_column(
        SQLEnum(TestSource), default=TestSource.REAL, nullable=False
    )

    # Relationships
    network_test: Mapped["NetworkTest"] = relationship(
        "NetworkTest", back_populates="diagnoses"
    )
    user: Mapped["User | None"] = relationship("User", back_populates="diagnoses")
