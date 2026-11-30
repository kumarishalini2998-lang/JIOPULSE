"""Application configuration from environment variables."""
from functools import lru_cache
from urllib.parse import urlsplit

from pydantic import model_validator
from pydantic_settings import BaseSettings


DEV_SECRET = "jiopulse-dev-secret-key-change-in-production"
DEV_DATABASE_URL = "sqlite:///./jiopulse.db"


class Settings(BaseSettings):
    # Local defaults are intentionally available only in development.
    DATABASE_URL: str = DEV_DATABASE_URL
    SECRET_KEY: str = DEV_SECRET
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 10080  # 7 days

    # Recovery is off unless every transport and public URL value is configured.
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = ""
    RESET_PUBLIC_BASE_URL: str = ""  # e.g. https://app.example.com

    @property
    def reset_email_enabled(self) -> bool:
        parsed = urlsplit(self.RESET_PUBLIC_BASE_URL)
        return bool(
            self.SMTP_HOST.strip() and 1 <= self.SMTP_PORT <= 65535
            and self.SMTP_USERNAME and self.SMTP_PASSWORD and self.SMTP_FROM_EMAIL
            and parsed.scheme == "https" and parsed.netloc and not parsed.username
            and not parsed.password and not parsed.path.strip("/") and not parsed.query
            and not parsed.fragment
        )

    # Explicit browser origins; the same-origin reverse proxy needs no CORS.
    BACKEND_CORS_ORIGINS: str = ""
    APP_ENV: str = "development"
    # An exposed production API is unsafe without a shared/edge quota.
    # Set only after the ingress quota is installed and verified on every instance.
    EDGE_LIMITS_CONFIRMED: bool = False

    @model_validator(mode="after")
    def validate_deployment(self):
        # Reject typos rather than accidentally treating an unknown environment
        # as development or silently accepting an unreviewed deployment mode.
        if self.APP_ENV not in ("development", "staging", "production"):
            raise ValueError("APP_ENV must be 'development', 'staging', or 'production'")
        if self.APP_ENV in ("staging", "production"):
            if not self.SECRET_KEY or len(self.SECRET_KEY) < 32 or self.SECRET_KEY == DEV_SECRET or self.SECRET_KEY.strip() != self.SECRET_KEY:
                raise ValueError("Staging/production requires a unique SECRET_KEY of at least 32 characters (not the development default)")
            if not self.DATABASE_URL or self.DATABASE_URL == DEV_DATABASE_URL:
                raise ValueError("Staging/production requires an explicit DATABASE_URL (not the development default)")
            parsed = urlsplit(self.DATABASE_URL)
            if parsed.scheme not in ("postgresql", "postgresql+psycopg", "postgresql+psycopg2") or not parsed.hostname or not parsed.path.strip("/") or not parsed.username or not parsed.password:
                raise ValueError("Staging/production DATABASE_URL must be a PostgreSQL URL with host, database, username and password")
            if self.APP_ENV == "production" and not self.EDGE_LIMITS_CONFIRMED:
                raise ValueError("Production requires EDGE_LIMITS_CONFIRMED after shared ingress limits have been verified")
        return self

    class Config:
        env_file = ".env"
        case_sensitive = True


@lru_cache
def get_settings() -> Settings:
    return Settings()
