"""User and preferences models."""
from __future__ import annotations

from typing import TYPE_CHECKING

import uuid
from datetime import datetime
from sqlalchemy import String, Boolean, DateTime, ForeignKey, Index

from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database.connection import Base

if TYPE_CHECKING:
    from app.database.models.complaint import Complaint
    from app.database.models.community import CommunityReport
    from app.database.models.diagnosis import Diagnosis
    from app.database.models.network_test import NetworkTest
    from app.database.models.report import DiagnosticReport


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        Index("ix_users_email", "email"),
    )

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(20), default="user", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    last_login: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    # Durable, per-account bearer revocation across all API instances.
    session_version: Mapped[int] = mapped_column(default=0, nullable=False)

    # Relationships
    preferences: Mapped["UserPreference | None"] = relationship(
        "UserPreference", back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    network_tests: Mapped[list["NetworkTest"]] = relationship(
        "NetworkTest", back_populates="user", cascade="all, delete-orphan"
    )
    diagnoses: Mapped[list["Diagnosis"]] = relationship(
        "Diagnosis", back_populates="user", cascade="all, delete-orphan"
    )
    community_reports: Mapped[list["CommunityReport"]] = relationship(
        "CommunityReport",
        foreign_keys="CommunityReport.user_id",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    diagnostic_reports: Mapped[list["DiagnosticReport"]] = relationship(
        "DiagnosticReport", back_populates="user", cascade="all, delete-orphan"
    )
    complaints: Mapped[list["Complaint"]] = relationship(
        "Complaint", back_populates="user", cascade="all, delete-orphan"
    )


class UserPreference(Base):
    __tablename__ = "user_preferences"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    theme: Mapped[str] = mapped_column(String(20), default="dark", nullable=False)
    default_test_duration: Mapped[int] = mapped_column(default=10, nullable=False)
    data_retention_days: Mapped[int] = mapped_column(default=90, nullable=False)
    notifications_enabled: Mapped[bool] = mapped_column(default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False
    )

    user: Mapped["User"] = relationship("User", back_populates="preferences")
