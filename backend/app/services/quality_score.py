"""Network quality scoring - ported from speed-test-app src/lib/quality.ts."""


def _normalize_download(value: float) -> float:
    """Normalize download speed to 0-100 score."""
    if value >= 100:
        return 100.0
    if value <= 0:
        return 0.0
    return min(100.0, (value / 100.0) * 100.0)


def _normalize_upload(value: float) -> float:
    """Normalize upload speed to 0-100 score."""
    if value >= 50:
        return 100.0
    if value <= 0:
        return 0.0
    return (value / 50.0) * 100.0


def _normalize_ping(value: float) -> float:
    """Normalize latency to 0-100 score (lower is better)."""
    if value <= 20:
        return 100.0
    if value >= 200:
        return 0.0
    return 100.0 - ((value - 20.0) / 180.0) * 100.0


def _normalize_jitter(value: float) -> float:
    """Normalize jitter to 0-100 score (lower is better)."""
    if value <= 5:
        return 100.0
    if value >= 50:
        return 0.0
    return 100.0 - ((value - 5.0) / 45.0) * 100.0


# Grade thresholds
_GRADE_THRESHOLDS = [
    (90, "A", "Excellent"),
    (75, "B", "Very Good"),
    (60, "C", "Good"),
    (40, "D", "Fair"),
    (0, "F", "Poor"),
]

# Weights for each metric
_WEIGHTS = {
    "download": 0.35,
    "upload": 0.25,
    "ping": 0.25,
    "jitter": 0.15,
}


def calculate_quality_score(
    download: float, upload: float, ping: float, jitter: float
) -> dict:
    """
    Calculate a network quality score from 0-100 with a letter grade.

    Returns dict with: score, grade, label, and individual metric scores.
    """
    download_score = _normalize_download(download)
    upload_score = _normalize_upload(upload)
    ping_score = _normalize_ping(ping)
    jitter_score = _normalize_jitter(jitter)

    weighted = (
        download_score * _WEIGHTS["download"]
        + upload_score * _WEIGHTS["upload"]
        + ping_score * _WEIGHTS["ping"]
        + jitter_score * _WEIGHTS["jitter"]
    )

    score = round(weighted)

    grade, label = "F", "Poor"
    for threshold, g, l in _GRADE_THRESHOLDS:
        if score >= threshold:
            grade, label = g, l
            break

    return {
        "score": score,
        "grade": grade,
        "label": label,
        "download_score": round(download_score),
        "upload_score": round(upload_score),
        "ping_score": round(ping_score),
        "jitter_score": round(jitter_score),
    }
