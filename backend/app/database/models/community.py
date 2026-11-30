"""Community report models."""
from __future__ import annotations

from typing import TYPE_CHECKING

import uuid
from datetime import datetime
from sqlalchemy import String, Double, DateTime, ForeignKey, JSON, Enum as SQLEnum, Text

from sqlalchemy.orm import Mapped, mapped_column, relationship
import enum
from app.database.connection import Base

if TYPE_CHECKING:
    from app.database.models.user import User


class IssueType(str, enum.Enum):
    SLOW_INTERNET = "slow_internet"
    HIGH_LATENCY = "high_latency"
    NO_CONNECTION = "no_connection"
    POOR_UPLOAD = "poor_upload"
    FREQUENT_DISCONNECTS = "frequent_disconnects"
    UNSTABLE_NETWORK = "unstable_network"
    POOR_INDOOR = "poor_indoor"
    LOCATION_ISSUE = "location_issue"
    OTHER = "other"


class ReportSeverity(str, enum.Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


class ReportStatus(str, enum.Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    RESOLVED = "resolved"


class CommunityReport(Base):
    __tablename__ = "community_reports"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    user_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    # Location (coarse-grained for privacy - rounded to 0.01°)
    latitude: Mapped[float] = mapped_column(Double, nullable=False)
    longitude: Mapped[float] = mapped_column(Double, nullable=False)
    geo_cell: Mapped[str | None] = mapped_column(String(50), nullable=True)

    # Issue details
    issue_type: Mapped[str] = mapped_column(
        SQLEnum(IssueType), nullable=False
    )
    severity: Mapped[str] = mapped_column(
        SQLEnum(ReportSeverity), nullable=False
    )
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Moderation
    status: Mapped[str] = mapped_column(
        SQLEnum(ReportStatus), default=ReportStatus.PENDING, nullable=False
    )
    is_demo: Mapped[bool] = mapped_column(default=False, nullable=False, index=True)

    # Timestamps
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False, index=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    reviewed_by: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    # Relationships
    user: Mapped["User | None"] = relationship(
        "User",
        foreign_keys=[user_id],
        back_populates="community_reports",
    )
