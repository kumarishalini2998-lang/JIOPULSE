"""Support / JioCare API routes."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field
import uuid

from app.services.mutation_throttle import throttle
from app.database.connection import get_db
from app.core.deps import get_current_user
from app.database.models.user import User
from app.database.models.complaint import Complaint, ComplaintStatus

router = APIRouter()

# Official support resources (reference links, not actual Jio API)
SUPPORT_RESOURCES = [
    {
        "title": "Jio Customer Care",
        "description": "Call 198 for Jio mobile and broadband support",
        "url": "https://www.jio.com/contact-us",
    },
    {
        "title": "MyJio App",
        "description": "Manage your Jio account, recharge, and troubleshoot",
        "url": "https://www.jio.com/myjio",
    },
    {
        "title": "Jio Support Portal",
        "description": "Submit and track service requests online",
        "url": "https://www.jio.com/support",
    },
    {
        "title": "Jio Store Locator",
        "description": "Find the nearest Jio store for in-person support",
        "url": "https://www.jio.com/store-locator",
    },
]


class ComplaintCreate(BaseModel):
    issue_description: str = Field(min_length=1, max_length=2000)


class ComplaintResponse(BaseModel):
    id: str
    reference_number: str
    status: str
    issue_description: str = Field(min_length=1, max_length=2000)
    created_at: str
    updated_at: str

    class Config:
        from_attributes = True


@router.get("/support/resources")
def get_resources():
    """Get official support resources and links."""
    return {"resources": SUPPORT_RESOURCES}


@router.post("/support/complaint", response_model=ComplaintResponse)
def create_complaint(
    complaint: ComplaintCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Log a manual complaint for tracking (does NOT submit to Jio)."""
    if not complaint.issue_description.strip():
        raise HTTPException(status_code=422, detail="Issue description cannot be blank")
    throttle("support-complaint", str(current_user.id), limit=5, window=300)
    import datetime

    ref = f"JIO-{datetime.datetime.utcnow().strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"

    db_complaint = Complaint(
        user_id=str(current_user.id),
        reference_number=ref,
        issue_description=complaint.issue_description.strip(),
        status=ComplaintStatus.SUBMITTED,
    )
    db.add(db_complaint)
    db.commit()
    db.refresh(db_complaint)

    return ComplaintResponse(
        id=str(db_complaint.id),
        reference_number=db_complaint.reference_number,
        status=db_complaint.status.value,
        issue_description=db_complaint.issue_description,
        created_at=db_complaint.created_at.isoformat(),
        updated_at=db_complaint.updated_at.isoformat(),
    )


@router.get("/support/complaints", response_model=list[ComplaintResponse])
def list_complaints(
    limit: int = Query(50, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List the current user's complaints."""
    complaints = (
        db.query(Complaint)
        .filter(Complaint.user_id == current_user.id)
        .order_by(Complaint.created_at.desc())
        .limit(limit)
        .all()
    )
    return [
        ComplaintResponse(
            id=str(c.id),
            reference_number=c.reference_number,
            status=c.status.value,
            issue_description=c.issue_description,
            created_at=c.created_at.isoformat(),
            updated_at=c.updated_at.isoformat(),
        )
        for c in complaints
    ]


@router.get("/support/complaints/{complaint_id}", response_model=ComplaintResponse)
def get_complaint(complaint_id: str, current_user: User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    case = db.query(Complaint).filter(Complaint.id == complaint_id, Complaint.user_id == current_user.id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    return ComplaintResponse(id=case.id, reference_number=case.reference_number,
                             status=case.status.value, issue_description=case.issue_description,
                             created_at=case.created_at.isoformat(), updated_at=case.updated_at.isoformat())
