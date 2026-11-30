"""Analytics API routes."""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, extract
from datetime import datetime, timedelta

from app.database.connection import get_db
from app.core.deps import get_current_user
from app.database.models.user import User
from app.database.models.network_test import NetworkTest, TestSource

router = APIRouter()


@router.get("/analytics/summary")
def get_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get dashboard summary statistics for real tests only."""
    tests = (
        db.query(NetworkTest)
        .filter(NetworkTest.user_id == current_user.id, NetworkTest.source == TestSource.REAL)
        .all()
    )

    if not tests:
        return {
            "total_tests": 0,
            "avg_download": 0,
            "avg_upload": 0,
            "avg_ping": 0,
            "avg_jitter": 0,
            "best_download": 0,
            "latest_test": None,
            "data_source": "none",
        }

    avg_download = sum(t.download_mbps for t in tests) / len(tests)
    avg_upload = sum(t.upload_mbps for t in tests) / len(tests)
    avg_ping = sum(t.ping_ms for t in tests) / len(tests)
    avg_jitter = sum(t.jitter_ms for t in tests) / len(tests)
    best_download = max(t.download_mbps for t in tests)
    latest = max(tests, key=lambda t: t.timestamp)

    return {
        "total_tests": len(tests),
        "avg_download": round(avg_download, 2),
        "avg_upload": round(avg_upload, 2),
        "avg_ping": round(avg_ping, 2),
        "avg_jitter": round(avg_jitter, 2),
        "best_download": round(best_download, 2),
        "latest_test": {
            "id": str(latest.id),
            "timestamp": latest.timestamp.isoformat(),
            "download_mbps": latest.download_mbps,
            "upload_mbps": latest.upload_mbps,
            "ping_ms": latest.ping_ms,
            "jitter_ms": latest.jitter_ms,
            "quality_score": latest.quality_score,
            "quality_grade": latest.quality_grade,
        },
        "data_source": "real",
    }


@router.get("/analytics/trends")
def get_trends(
    days: int = Query(30, ge=1, le=90),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get time-series trend data for real tests only."""
    cutoff = datetime.utcnow() - timedelta(days=days)
    tests = (
        db.query(NetworkTest)
        .filter(
            NetworkTest.user_id == current_user.id,
            NetworkTest.source == TestSource.REAL,
            NetworkTest.timestamp >= cutoff,
        )
        .order_by(NetworkTest.timestamp.asc())
        .all()
    )
    # Group by day
    daily = {}
    for t in tests:
        day = t.timestamp.strftime("%Y-%m-%d")
        if day not in daily:
            daily[day] = {"download": [], "upload": [], "ping": [], "jitter": []}
        daily[day]["download"].append(t.download_mbps)
        daily[day]["upload"].append(t.upload_mbps)
        daily[day]["ping"].append(t.ping_ms)
        daily[day]["jitter"].append(t.jitter_ms)

    trends = []
    for day in sorted(daily.keys()):
        d = daily[day]
        trends.append(
            {
                "date": day,
                "avg_download": round(sum(d["download"]) / len(d["download"]), 2),
                "avg_upload": round(sum(d["upload"]) / len(d["upload"]), 2),
                "avg_ping": round(sum(d["ping"]) / len(d["ping"]), 2),
                "avg_jitter": round(sum(d["jitter"]) / len(d["jitter"]), 2),
                "test_count": len(d["download"]),
            }
        )

    return {"trends": trends, "period_days": days}


@router.get("/analytics/area-comparison")
def get_area_comparison(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get ISP/server comparison for real tests only (not geographic area)."""
    tests = (
        db.query(NetworkTest)
        .filter(NetworkTest.user_id == current_user.id, NetworkTest.source == TestSource.REAL)
        .all()
    )
    if not tests:
        return {"areas": []}

    # Group by ISP/region if available
    areas = {}
    for t in tests:
        key = t.isp_name or t.server_region or "Unknown"
        if key not in areas:
            areas[key] = {"download": [], "upload": [], "ping": [], "count": 0}
        areas[key]["download"].append(t.download_mbps)
        areas[key]["upload"].append(t.upload_mbps)
        areas[key]["ping"].append(t.ping_ms)
        areas[key]["count"] += 1

    result = []
    for name, d in areas.items():
        result.append(
            {
                "area": name,
                "avg_download": round(sum(d["download"]) / len(d["download"]), 2),
                "avg_upload": round(sum(d["upload"]) / len(d["upload"]), 2),
                "avg_ping": round(sum(d["ping"]) / len(d["ping"]), 2),
                "test_count": d["count"],
            }
        )

    return {"areas": result}


@router.get("/analytics/history")
def get_history(limit: int = Query(50, ge=1, le=500), offset: int = Query(0, ge=0),
                days: int | None = Query(None, ge=1, le=365),
                current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Paginated server-side real measurement history, scoped to the authenticated user."""
    from app.api.network_tests import test_response
    query = db.query(NetworkTest).filter(NetworkTest.user_id == current_user.id,
                                         NetworkTest.source == TestSource.REAL)
    if days is not None:
        query = query.filter(NetworkTest.timestamp >= datetime.utcnow() - timedelta(days=days))
    total = query.count()
    rows = query.order_by(NetworkTest.timestamp.desc(), NetworkTest.id.desc()).offset(offset).limit(limit).all()
    return {"items": [test_response(row) for row in rows], "total": total,
            "limit": limit, "offset": offset, "data_source": "real" if total else "none"}
