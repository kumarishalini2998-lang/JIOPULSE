"""JIOPULSE FastAPI application."""
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from urllib.parse import urlsplit

from app.config import get_settings
from app.core.observability import request_telemetry
from app.database.connection import engine, init_db
from sqlalchemy import text
from hashlib import sha256
from sqlalchemy.exc import SQLAlchemyError

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    # Production schema is managed externally: never create or modify tables on boot.
    if settings.APP_ENV == "development":
        init_db()
    yield
    # Shutdown


app = FastAPI(
    title="JIOPULSE API",
    description="Network Experience Intelligence Platform",
    version="1.0.0",
    lifespan=lifespan,
)

app.middleware('http')(request_telemetry)

# CORS
origins = [o.strip().rstrip("/") for o in settings.BACKEND_CORS_ORIGINS.split(",") if o.strip()]
# Bearer tokens are sent in Authorization, not cookies. Never combine wildcard
# origins with credentialed CORS; only explicitly configured origins may call us.
if any(
    origin == "*"
    or (urlsplit(origin).scheme not in ("http", "https"))
    or not urlsplit(origin).netloc
    or urlsplit(origin).path not in ("", "/")
    or urlsplit(origin).query
    or urlsplit(origin).fragment
    for origin in origins
):
    raise ValueError("BACKEND_CORS_ORIGINS must contain only explicit http(s) origins")
if origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )


# Health check
@app.get("/health")
def health_check():
    return {"status": "ok", "service": "jiopulse-api", "version": "1.0.0"}


@app.get("/ready")
def readiness_check():
    """Database and versioned-schema readiness in staging and production."""
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
            if settings.APP_ENV != 'development':
                from scripts.db_migrate import files
                expected = [(p.name, sha256(p.read_bytes()).hexdigest()) for p in files()]
                applied = list(connection.execute(text('SELECT name, sha256 FROM public.schema_migrations ORDER BY applied_at, name')))
                if [tuple(row) for row in applied] != expected:
                    raise HTTPException(status_code=503, detail='Schema migration mismatch')
    except SQLAlchemyError:
        raise HTTPException(status_code=503, detail="Database or schema unavailable") from None
    return {"status": "ok", "service": "jiopulse-api"}


# Include routers
from app.api import (  # noqa: E402
    auth,
    users,
    network_tests,
    diagnosis,
    community,
    analytics,
    reports,
    support,
    admin,
    network_speedtest,
    monitoring,
)

app.include_router(auth.router, prefix="/api/v1", tags=["auth"])
app.include_router(users.router, prefix="/api/v1", tags=["users"])
app.include_router(network_tests.router, prefix="/api/v1", tags=["network-tests"])
app.include_router(diagnosis.router, prefix="/api/v1", tags=["diagnosis"])
app.include_router(community.router, prefix="/api/v1", tags=["community"])
app.include_router(analytics.router, prefix="/api/v1", tags=["analytics"])
app.include_router(reports.router, prefix="/api/v1", tags=["reports"])
app.include_router(support.router, prefix="/api/v1", tags=["support"])
app.include_router(admin.router, prefix="/api/v1", tags=["admin"])
app.include_router(network_speedtest.router, tags=["speedtest"])

app.include_router(monitoring.router, prefix="/api/v1", tags=["monitoring"])
