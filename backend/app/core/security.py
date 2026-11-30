"""Security utilities: password hashing, JWTs, and scoped recovery proofs."""
from datetime import datetime, timedelta
from typing import Optional
import jwt
import bcrypt
from app.config import get_settings

settings = get_settings()


def hash_password(password: str) -> str:
    """Hash a password using bcrypt."""
    pwd_bytes = password.encode("utf-8")
    if len(pwd_bytes) > 72:
        raise ValueError("Password exceeds bcrypt 72-byte limit")
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(pwd_bytes, salt)
    return hashed.decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a password against its hash."""
    pwd_bytes = plain_password.encode("utf-8")
    if len(pwd_bytes) > 72:
        return False
    hashed_bytes = hashed_password.encode("utf-8")
    return bcrypt.checkpw(pwd_bytes, hashed_bytes)


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Create an access-only JWT; caller claims cannot override token purpose."""
    to_encode = data.copy()
    now = datetime.utcnow()
    expire = now + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire, "iat": now, "purpose": "access"})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_access_token(token: str) -> Optional[dict]:
    """Reject recovery proofs or unscoped JWTs as bearer credentials."""
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        return payload if payload.get("purpose") == "access" else None
    except jwt.PyJWTError:
        return None


def create_recovery_token(user_id: str, password_hash: str) -> str:
    """Short-lived password-bound proof; old proofs fail after password change.

    This primitive is not an email transport or a reset endpoint. A delivery
    service must be configured before exposing a request/consume flow.
    """
    import hashlib
    now = datetime.utcnow()
    fingerprint = hashlib.sha256(password_hash.encode("utf-8")).hexdigest()
    return jwt.encode({"sub": user_id, "purpose": "password_reset", "pwd": fingerprint,
                       "iat": now, "exp": now + timedelta(minutes=15)},
                      settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_recovery_token(token: str, password_hash: str) -> Optional[str]:
    """Validate scope, expiry, and current password binding (not access JWTs)."""
    import hashlib
    import hmac
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM],
                             options={"require": ["sub", "iat", "exp", "purpose", "pwd"]})
        if (payload.get("purpose") != "password_reset"
                or not isinstance(payload.get("sub"), str) or not payload["sub"]
                or not hmac.compare_digest(str(payload.get("pwd")), hashlib.sha256(password_hash.encode("utf-8")).hexdigest())):
            return None
        return payload["sub"]
    except (jwt.PyJWTError, TypeError, ValueError):
        return None


def create_reset_challenge() -> tuple[str, str]:
    """Return cryptographically random bearer secret and its database-safe digest."""
    import secrets
    import hashlib
    token = secrets.token_urlsafe(32)
    return token, hashlib.sha256(token.encode("ascii")).hexdigest()


def reset_token_hash(token: str) -> str:
    import hashlib
    return hashlib.sha256(token.encode("ascii")).hexdigest()


def password_fingerprint(password_hash: str) -> str:
    import hashlib
    return hashlib.sha256(password_hash.encode("utf-8")).hexdigest()
