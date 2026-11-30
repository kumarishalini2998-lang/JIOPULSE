"""Diagnostic report models."""
from __future__ import annotations

from typing import TYPE_CHECKING

import uuid
from datetime import datetime
from sqlalchemy import String, DateTime, ForeignKey, JSON, Enum as SQLEnum

from sqlalchemy.orm import Mapped, mapped_column, relationship
import enum
from app.database.connection import Base

if TYPE_CHECKING:
    from app.database.models.user import User


class ReportSource(str, enum.Enum):
    REAL = "real"
    DEMO = "demo"


class DiagnosticReport(Base):
    __tablename__ = "diagnostic_reports"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )

    network_test_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("network_tests.id", ondelete="SET NULL"), nullable=True)
    diagnosis_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("diagnoses.id", ondelete="SET NULL"), nullable=True)

    title: Mapped[str] = mapped_column(String(255), nullable=False)
    summary: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    test_results: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    diagnosis: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    recommendations: Mapped[list | None] = mapped_column(JSON, nullable=True)

    source: Mapped[str] = mapped_column(
        SQLEnum(ReportSource), default=ReportSource.REAL, nullable=False
    )

    generated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    # Relationships
    user: Mapped["User"] = relationship("User", back_populates="diagnostic_reports")
