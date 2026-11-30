"""Authentication API routes."""
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from pydantic import BaseModel, EmailStr, Field, field_validator

from app.database.connection import get_db
from app.core.security import (hash_password, verify_password, create_access_token,
                               create_reset_challenge, reset_token_hash, password_fingerprint)
from app.database.models.user import User
from app.database.models.password_reset import PasswordReset
from app.config import get_settings
from datetime import datetime, timedelta
from email.message import EmailMessage
from urllib.parse import urlencode
import smtplib
import logging
from sqlalchemy import update, select
from app.core.deps import get_current_user
from collections import defaultdict, deque
from threading import Lock
from time import monotonic


router = APIRouter()
logger = logging.getLogger(__name__)
_GENERIC_RESET = {"message": "If an account exists with that email, a password reset link will be sent."}

# Per-process backstop only: multi-worker deployments need an edge/shared-store
# rate limiter. Never trust caller-supplied forwarded-IP headers here.
_attempts = defaultdict(deque)
_attempts_lock = Lock()
_DUMMY_HASH = hash_password("dummy-auth-password-never-used")


def _throttle(request: Request, action: str, *, limit: int = 10, window: int = 300):
    peer = request.client.host if request.client else "unknown"
    key = (action, peer)
    now = monotonic()
    with _attempts_lock:
        history = _attempts[key]
        while history and history[0] <= now - window:
            history.popleft()
        if len(history) >= limit:
            raise HTTPException(status_code=429, detail="Too many attempts", headers={"Retry-After": str(window)})
        history.append(now)
        # Reclaim expired keys to avoid retaining unbounded client addresses.
        if len(_attempts) > 4096:
            for stale in list(_attempts):
                if not _attempts[stale] or _attempts[stale][-1] <= now - window:
                    del _attempts[stale]



class RegisterRequest(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=1, max_length=80)
    password: str = Field(min_length=8, max_length=72)

    @field_validator("password")
    @classmethod
    def bcrypt_password_length(cls, value: str) -> str:
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password exceeds bcrypt 72-byte limit")
        return value


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict


class UserResponse(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    is_active: bool
    created_at: str


@router.post("/auth/register", response_model=LoginResponse)
def register(request: RegisterRequest, http_request: Request, db: Session = Depends(get_db)):
    """Register a new user account."""
    _throttle(http_request, "register", limit=30, window=300)
    existing = db.query(User).filter(User.email == request.email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered",
        )

    user = User(
        email=request.email,
        full_name=request.full_name,
        hashed_password=hash_password(request.password),
        role="user",
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="Email already registered")
    db.refresh(user)

    token = create_access_token({"sub": str(user.id), "sv": user.session_version})
    return LoginResponse(
        access_token=token,
        user={
            "id": str(user.id),
            "email": user.email,
            "full_name": user.full_name,
            "role": user.role,
        },
    )


@router.post("/auth/login", response_model=LoginResponse)
def login(
    request: Request,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    """Login with email and password."""
    _throttle(request, "login", limit=10, window=300)
    user = db.query(User).filter(User.email == form_data.username).first()
    if not verify_password(form_data.password, user.hashed_password if user else _DUMMY_HASH) or not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated",
        )

    from datetime import datetime
    user.last_login = datetime.utcnow()
    db.commit()

    token = create_access_token({"sub": str(user.id), "sv": user.session_version})
    return LoginResponse(
        access_token=token,
        user={
            "id": str(user.id),
            "email": user.email,
            "full_name": user.full_name,
            "role": user.role,
        },
    )


@router.get("/auth/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    """Get current authenticated user."""
    return UserResponse(
        id=str(current_user.id),
        email=current_user.email,
        full_name=current_user.full_name,
        role=current_user.role,
        is_active=current_user.is_active,
        created_at=current_user.created_at.isoformat(),
    )


@router.post("/auth/logout")
def logout():
    """Logout (client clears the token)."""
    return {"message": "Logged out successfully"}


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=1, max_length=256)
    new_password: str = Field(min_length=8, max_length=72)

    @field_validator("new_password")
    @classmethod
    def bcrypt_password_length(cls, value: str) -> str:
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password exceeds bcrypt 72-byte limit")
        return value


def _send_reset_email(address: str, token: str):
    settings = get_settings()
    url = settings.RESET_PUBLIC_BASE_URL.rstrip("/") + "/reset-password?" + urlencode({"token": token})
    message = EmailMessage()
    message["From"] = settings.SMTP_FROM_EMAIL
    message["To"] = address
    message["Subject"] = "Reset your JIOPULSE password"
    message.set_content(f"Use this link to reset your password (expires in 15 minutes):\n{url}\n\nIf you did not request this, ignore this message.")
    # Enforce TLS with certificate verification and authentication; never silently
    # downgrade to plaintext SMTP, even if the server refuses STARTTLS.
    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as smtp:
        smtp.ehlo()
        smtp.starttls()
        smtp.ehlo()
        smtp.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
        smtp.send_message(message)



@router.post("/auth/forgot-password")
def forgot_password(request: ForgotPasswordRequest, http_request: Request, db: Session = Depends(get_db)):
    _throttle(http_request, "forgot", limit=5, window=300)
    if not get_settings().reset_email_enabled:
        raise HTTPException(status_code=503, detail="Password reset is not configured. Contact the administrator.")
    user = db.query(User).filter(User.email == request.email, User.is_active.is_(True)).first()
    if user:
        token, digest = create_reset_challenge()
        # Commit before delivery: a successfully transmitted token must be usable.
        db.add(PasswordReset(token_hash=digest, user_id=user.id,
                             password_fingerprint=password_fingerprint(user.hashed_password),
                             expires_at=datetime.utcnow() + timedelta(minutes=15)))
        db.commit()
        try:
            _send_reset_email(user.email, token)
        except (OSError, smtplib.SMTPException):
            logger.exception("Password reset email delivery failed")
            # Invalidate undelivered challenge without disclosing account status.
            db.query(PasswordReset).filter(PasswordReset.token_hash == digest).delete()
            db.commit()
    return _GENERIC_RESET


@router.post("/auth/reset-password")
def reset_password(request: ResetPasswordRequest, http_request: Request, db: Session = Depends(get_db)):
    _throttle(http_request, "reset", limit=5, window=300)
    if not get_settings().reset_email_enabled:
        raise HTTPException(status_code=503, detail="Password reset is not configured. Contact the administrator.")
    invalid = HTTPException(status_code=400, detail="Invalid or expired password reset link")
    # PostgreSQL row lock protects consumption against concurrent requests; SQLite
    # uses the conditional UPDATE below as a second guard.
    challenge = db.execute(select(PasswordReset).where(
        PasswordReset.token_hash == reset_token_hash(request.token)
    ).with_for_update()).scalar_one_or_none()
    now = datetime.utcnow()
    if not challenge or challenge.consumed_at is not None or challenge.expires_at <= now:
        raise invalid
    user = db.get(User, challenge.user_id)
    if not user or not user.is_active or challenge.password_fingerprint != password_fingerprint(user.hashed_password):
        raise invalid
    new_hash = hash_password(request.new_password)
    # Conditional update serializes competing consumers on the same row across workers.
    claimed = db.execute(update(PasswordReset).where(
        PasswordReset.token_hash == challenge.token_hash,
        PasswordReset.consumed_at.is_(None), PasswordReset.expires_at > now,
    ).values(consumed_at=now))
    if claimed.rowcount != 1:
        db.rollback()
        raise invalid
    # Guard against another reset (or password update) between lookup and claim.
    changed = db.execute(update(User).where(
        User.id == user.id, User.is_active.is_(True), User.hashed_password == user.hashed_password,
    ).values(hashed_password=new_hash, session_version=User.session_version + 1))
    if changed.rowcount != 1:
        db.rollback()
        raise invalid
    db.commit()
    return {"message": "Password reset successfully; all previous sessions have been revoked"}


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=72)
    new_password: str = Field(min_length=8, max_length=72)

    @field_validator('new_password')
    @classmethod
    def password_byte_limit(cls, value: str) -> str:
        if len(value.encode('utf-8')) > 72:
            raise ValueError('Password exceeds bcrypt 72-byte limit')
        return value


@router.post('/auth/change-password')
def change_password(payload: ChangePasswordRequest, http_request: Request,
                    current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _throttle(http_request, 'change-password', limit=5, window=300)
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail='Current password is incorrect')
    new_hash = hash_password(payload.new_password)
    changed = db.execute(update(User).where(
        User.id == current_user.id, User.hashed_password == current_user.hashed_password,
        User.is_active.is_(True),
    ).values(hashed_password=new_hash, session_version=User.session_version + 1))
    if changed.rowcount != 1:
        db.rollback()
        raise HTTPException(status_code=409, detail='Password changed concurrently; sign in again')
    db.query(PasswordReset).filter(PasswordReset.user_id == current_user.id).delete(synchronize_session=False)
    db.commit()
    return {'message': 'Password changed; all sessions revoked. Sign in again.'}


@router.post('/auth/revoke-sessions')
def revoke_sessions(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.execute(update(User).where(User.id == current_user.id).values(session_version=User.session_version + 1))
    db.commit()
    return {'message': 'All sessions revoked. Sign in again.'}
