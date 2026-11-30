"""User API routes."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field, ConfigDict
from typing import Literal

from app.database.connection import get_db
from app.core.deps import get_current_user
from app.database.models.user import User, UserPreference
from app.services.privacy import delete_account, retention_counts

router = APIRouter()


class UpdateProfileRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    full_name: str | None = Field(default=None, min_length=1, max_length=80)
    theme: Literal["dark", "light"] | None = None
    data_retention_days: Literal[30, 60, 90, 180, 365] | None = None


@router.get("/users/me/preferences")
def get_preferences(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get current user's preferences."""
    prefs = current_user.preferences
    if not prefs:
        # Create default preferences
        prefs = UserPreference(user_id=str(current_user.id))
        db.add(prefs)
        db.commit()
        db.refresh(prefs)
    return {
        "theme": prefs.theme,
        "default_test_duration": prefs.default_test_duration,
        "data_retention_days": prefs.data_retention_days,
        "notifications_enabled": prefs.notifications_enabled,
    }


@router.put("/users/me/preferences")
def update_preferences(
    request: UpdateProfileRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update current user's preferences."""
    prefs = current_user.preferences
    if not prefs:
        prefs = UserPreference(user_id=str(current_user.id))
        db.add(prefs)

    if request.full_name is not None:
        current_user.full_name = request.full_name
    if request.theme is not None:
        prefs.theme = request.theme

    if request.data_retention_days is not None:
        prefs.data_retention_days = request.data_retention_days

    db.commit()
    db.refresh(prefs)
    return {
        "theme": prefs.theme,
        "default_test_duration": prefs.default_test_duration,
        "data_retention_days": prefs.data_retention_days,
        "notifications_enabled": prefs.notifications_enabled,
    }


@router.get("/users/me/privacy")
def privacy_status(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Effective retention policy and aggregate backlog (no third-party identifiers)."""
    return {"data_retention_days": current_user.preferences.data_retention_days if current_user.preferences else 90,
            "retention_backlog": retention_counts(db)}


class DeleteAccountRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    confirmation: Literal["DELETE"]


@router.delete("/users/me", status_code=204)
def remove_account(request: DeleteAccountRequest, current_user: User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    """Permanently delete account and its contributed data; existing JWTs cease to work."""
    delete_account(db, current_user)
