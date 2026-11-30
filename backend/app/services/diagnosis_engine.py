"""AI-assisted network diagnosis engine using deterministic rules."""
from app.database.models.diagnosis import DiagnosisCondition, Severity


def diagnose_network(
    download: float,
    upload: float,
    ping: float,
    jitter: float,
    packet_loss: float | None = None,
) -> dict:
    """
    Analyze network measurements and produce a diagnosis.

    Uses deterministic rules based on industry-standard thresholds.
    Never invents causes without supporting evidence.
    """
    conditions = []
    evidence = {}
    explanations = {}
    recommendations = []

    # --- Latency Analysis ---
    if ping > 150:
        conditions.append(DiagnosisCondition.HIGH_LATENCY)
        evidence["ping"] = {"value": ping, "threshold": 150, "status": "high"}
        explanations["high_latency"] = (
            f"Latency of {ping:.1f}ms exceeds the 150ms threshold for responsive browsing. "
            "This can cause lag in video calls, gaming, and slow page loads."
        )
        recommendations.append("Try connecting closer to your router or use a wired connection.")
        recommendations.append("Check if other devices are consuming bandwidth.")
    elif ping > 60:
        evidence["ping"] = {"value": ping, "threshold": 60, "status": "moderate"}
        explanations["moderate_latency"] = (
            f"Latency of {ping:.1f}ms is acceptable for most tasks but may affect real-time applications."
        )
    else:
        evidence["ping"] = {"value": ping, "threshold": 60, "status": "good"}

    # --- Jitter Analysis ---
    if jitter > 30:
        conditions.append(DiagnosisCondition.HIGH_JITTER)
        evidence["jitter"] = {"value": jitter, "threshold": 30, "status": "high"}
        explanations["high_jitter"] = (
            f"Jitter of {jitter:.1f}ms indicates significant variation in latency. "
            "This causes choppy voice calls and unstable video streams."
        )
        recommendations.append("Close background applications that may be using the network.")
        recommendations.append("Consider using Quality of Service (QoS) settings on your router.")
    elif jitter > 15:
        evidence["jitter"] = {"value": jitter, "threshold": 15, "status": "moderate"}
    else:
        evidence["jitter"] = {"value": jitter, "threshold": 15, "status": "good"}

    # --- Download Analysis ---
    if download < 5:
        conditions.append(DiagnosisCondition.LOW_DOWNLOAD)
        evidence["download"] = {"value": download, "threshold": 5, "status": "poor"}
        explanations["low_download"] = (
            f"Download speed of {download:.1f} Mbps is below the 5 Mbps minimum for smooth streaming. "
            "Video may buffer and large files will take long to download."
        )
        recommendations.append("Restart your router and modem.")
        recommendations.append("Check for background downloads or updates.")
        recommendations.append("Contact your ISP if speeds remain consistently low.")
    elif download < 25:
        evidence["download"] = {"value": download, "threshold": 25, "status": "fair"}
        explanations["fair_download"] = (
            f"Download speed of {download:.1f} Mbps supports basic browsing and SD streaming "
            "but may struggle with 4K video or multiple users."
        )
    else:
        evidence["download"] = {"value": download, "threshold": 25, "status": "good"}

    # --- Upload Analysis ---
    if upload < 3:
        conditions.append(DiagnosisCondition.LOW_UPLOAD)
        evidence["upload"] = {"value": upload, "threshold": 3, "status": "poor"}
        explanations["low_upload"] = (
            f"Upload speed of {upload:.1f} Mbps is below the 3 Mbps minimum for video calls. "
            "Uploading files and video conferencing may be affected."
        )
        recommendations.append("Stop uploading large files or backups during critical tasks.")
        recommendations.append("Check if other devices are uploading data.")
    elif upload < 10:
        evidence["upload"] = {"value": upload, "threshold": 10, "status": "fair"}
    else:
        evidence["upload"] = {"value": upload, "threshold": 10, "status": "good"}

    # --- Stability Analysis (derived from jitter + ping variance) ---
    if jitter > 20 and ping > 80:
        conditions.append(DiagnosisCondition.UNSTABLE)
        evidence["stability"] = {"jitter": jitter, "ping": ping, "status": "unstable"}
        explanations["unstable"] = (
            "The combination of high jitter and elevated latency suggests an unstable connection. "
            "This is common with congested cellular networks or weak Wi-Fi signals."
        )
        recommendations.append("Move closer to your Wi-Fi router or access point.")
        recommendations.append("If on cellular, check your signal strength and location.")
        recommendations.append("Try testing at a different time to check for congestion patterns.")

    # --- Packet Loss Analysis ---
    if packet_loss is not None and packet_loss > 2:
        conditions.append(DiagnosisCondition.UNSTABLE)
        evidence["packet_loss"] = {"value": packet_loss, "threshold": 2, "status": "high"}
        explanations["packet_loss"] = (
            f"Packet loss of {packet_loss:.1f}% indicates data is not reaching its destination. "
            "This causes retransmissions, lag, and dropped connections."
        )
        recommendations.append("Check cable connections if using wired internet.")
        recommendations.append("Interference from other devices may affect Wi-Fi — try a different channel.")

    # --- Determine primary condition and severity ---
    if not conditions:
        primary_condition = DiagnosisCondition.NORMAL
        severity = Severity.LOW
        confidence = 0.9
        explanations["normal"] = (
            "Your network performance is within normal ranges. "
            "All metrics are within acceptable thresholds for typical internet usage."
        )
        recommendations.append("No action needed. Your connection is performing well.")
    else:
        primary_condition = conditions[0]
        # Remove duplicates
        conditions = list(dict.fromkeys(conditions))

        # Severity based on number and type of conditions
        critical_conditions = {
            DiagnosisCondition.LOW_DOWNLOAD,
            DiagnosisCondition.LOW_UPLOAD,
        }
        high_conditions = {
            DiagnosisCondition.HIGH_LATENCY,
            DiagnosisCondition.UNSTABLE,
        }

        if any(c in critical_conditions for c in conditions) and len(conditions) >= 2:
            severity = Severity.CRITICAL
            confidence = 0.85
        elif any(c in high_conditions for c in conditions):
            severity = Severity.HIGH
            confidence = 0.8
        elif len(conditions) >= 2:
            severity = Severity.MEDIUM
            confidence = 0.75
        else:
            severity = Severity.MEDIUM
            confidence = 0.7

    return {
        "condition": primary_condition.value,
        "all_conditions": [c.value for c in conditions],
        "severity": severity.value,
        "confidence": confidence,
        "evidence": evidence,
        "explanations": explanations,
        "recommendations": recommendations,
    }
