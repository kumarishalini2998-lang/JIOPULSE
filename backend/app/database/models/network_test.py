"""Network test models."""
from __future__ import annotations

from typing import TYPE_CHECKING

import uuid
from datetime import datetime
from sqlalchemy import String, Double, DateTime, ForeignKey, JSON, Enum as SQLEnum, Index

from sqlalchemy.orm import Mapped, mapped_column, relationship
import enum
from app.database.connection import Base

if TYPE_CHECKING:
    from app.database.models.diagnosis import Diagnosis
    from app.database.models.user import User


class TestSource(str, enum.Enum):
    REAL = "real"
    DEMO = "demo"


class NetworkTest(Base):
    __tablename__ = "network_tests"
    __table_args__ = (
        Index("ix_network_tests_timestamp", "timestamp"),
        Index("ix_network_tests_source", "source"),
    )

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    user_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    timestamp: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    # Core metrics
    download_mbps: Mapped[float] = mapped_column(Double, nullable=False)
    upload_mbps: Mapped[float] = mapped_column(Double, nullable=False)
    ping_ms: Mapped[float] = mapped_column(Double, nullable=False)
    jitter_ms: Mapped[float] = mapped_column(Double, nullable=False)
    packet_loss_pct: Mapped[float | None] = mapped_column(Double, nullable=True)

    # Context
    isp_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    ip_address: Mapped[str | None] = mapped_column(String(45), nullable=True)
    connection_type: Mapped[str | None] = mapped_column(String(50), nullable=True)
    server_region: Mapped[str | None] = mapped_column(String(255), nullable=True)

    # Quality
    quality_score: Mapped[int | None] = mapped_column(Double, nullable=True)
    quality_grade: Mapped[str | None] = mapped_column(String(5), nullable=True)

    # Data integrity
    source: Mapped[str] = mapped_column(
        SQLEnum(TestSource), default=TestSource.REAL, nullable=False
    )

    # Raw samples for detailed analysis
    download_samples: Mapped[list | None] = mapped_column(JSON, nullable=True)
    upload_samples: Mapped[list | None] = mapped_column(JSON, nullable=True)
    ping_samples: Mapped[list | None] = mapped_column(JSON, nullable=True)

    # Relationships
    user: Mapped["User | None"] = relationship("User", back_populates="network_tests")
    diagnoses: Mapped[list["Diagnosis"]] = relationship(
        "Diagnosis", back_populates="network_test", cascade="all, delete-orphan"
    )
