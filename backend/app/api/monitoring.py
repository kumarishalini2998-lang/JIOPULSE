"""Admin-only operational retention visibility. Avoid exposing identities or metrics publicly."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.deps import get_current_admin
from app.database.connection import get_db
from app.database.models.user import User
from app.services.privacy import retention_counts

router = APIRouter()


@router.get('/admin/monitoring/retention')
def retention_monitor(admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    """Non-mutating policy backlog; schedule the separate CLI for enforcement."""
    return {"backlog": retention_counts(db), "unit": "tests", "scheduler": "external"}
