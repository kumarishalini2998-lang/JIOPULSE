import { computeScore, qualityLabel, improvementFor } from "@/lib/score";

/**
 * Deterministic, rule-based diagnosis. Runs on measurements only — it never
 * invents a fault. Anything that would require operator-side visibility
 * (congestion, tower issues, outages) is emitted as a hypothesis, never a
 * finding.
 */

const SEVERITY_RANK = { none: 0, low: 1, moderate: 2, high: 3 };

export function diagnose(metrics = {}, history = [], context = {}) {
  const score = computeScore(metrics);
  const findings = [];
  const hypotheses = [];

  const download = typeof metrics.download === "number" ? metrics.download : null;
  const upload = typeof metrics.upload === "number" ? metrics.upload : null;
  const ping = typeof metrics.ping === "number" ? metrics.ping : null;
  const jitter = typeof metrics.jitter === "number" ? metrics.jitter : null;
  const failure = typeof metrics.requestFailurePct === "number" ? metrics.requestFailurePct : null;

  if (ping != null && ping > 120) {
    findings.push({
      id: "high_latency",
      title: "High latency",
      severity: "high",
      evidence: [`Median round-trip ${ping.toFixed(0)} ms across ${metrics.latencySamples || "several"} probes`],
      explanation:
        "Every request waits on this delay. It shows up as lag in calls and games and as a sluggish feel when loading pages.",
      action: "Test on ethernet or move next to the router, then retest to see whether the delay is the Wi-Fi hop.",
    });
  } else if (ping != null && ping > 60) {
    findings.push({
      id: "elevated_latency",
      title: "Elevated latency",
      severity: "moderate",
      evidence: [`Median round-trip ${ping.toFixed(0)} ms`],
      explanation: "Latency is workable but above the comfortable range for real-time use.",
      action: "Close background syncs and check whether latency drops with a wired connection.",
    });
  }

  if (jitter != null && jitter > 20) {
    findings.push({
      id: "high_jitter",
      title: "Unstable latency (high jitter)",
      severity: "high",
      evidence: [`Jitter ${jitter.toFixed(1)} ms — round trips vary widely between probes`],
      explanation:
        "The connection responds inconsistently. Voice and video calls break up even when raw speed looks fine.",
      action: "Look for interference or a saturated uplink; retest with other devices disconnected.",
    });
  } else if (jitter != null && jitter > 10) {
    findings.push({
      id: "moderate_jitter",
      title: "Moderate jitter",
      severity: "low",
      evidence: [`Jitter ${jitter.toFixed(1)} ms`],
      explanation: "Latency fluctuates enough to be noticeable in real-time applications.",
      action: "Prefer a 5 GHz band or wired link for calls.",
    });
  }

  if (download != null && download < 10) {
    findings.push({
      id: "slow_download",
      title: "Slow download throughput",
      severity: "high",
      evidence: [`Sustained download ${download.toFixed(1)} Mbps against JIOPULSE edge`],
      explanation: "Large pages, updates and HD streams will struggle at this throughput.",
      action: "Check for a rate limit on your plan, competing downloads, and Wi-Fi signal strength.",
    });
  } else if (download != null && download < 25) {
    findings.push({
      id: "below_par_download",
      title: "Download below comfortable range",
      severity: "moderate",
      evidence: [`Sustained download ${download.toFixed(1)} Mbps`],
      explanation: "Fine for browsing, tight for multiple HD streams at once.",
      action: "Retest at a quiet time to separate peak-hour effects from a persistent limit.",
    });
  }

  if (upload != null && upload < 3) {
    findings.push({
      id: "slow_upload",
      title: "Slow upload throughput",
      severity: "high",
      evidence: [`Sustained upload ${upload.toFixed(1)} Mbps`],
      explanation: "Video calls, backups and file sharing will be limited by this ceiling.",
      action: "Pause cloud backups and check whether the plan's uplink is genuinely this low.",
    });
  } else if (upload != null && upload < 8) {
    findings.push({
      id: "below_par_upload",
      title: "Upload below comfortable range",
      severity: "moderate",
      evidence: [`Sustained upload ${upload.toFixed(1)} Mbps`],
      explanation: "Uploads and group video calls may degrade under load.",
      action: "Retest while nothing else is uploading.",
    });
  }

  if (failure != null && failure >= 5) {
    findings.push({
      id: "intermittent",
      title: "Intermittent connectivity",
      severity: "high",
      evidence: [`${failure.toFixed(1)}% of latency probes failed to complete`],
      explanation: "Some requests never completed — the connection drops or stalls rather than just running slowly.",
      action: "Note the exact times it drops and check cable/router power stability before contacting support.",
    });
  }

  // Hypotheses — explicitly not confirmed.
  const hour = new Date().getHours();
  if (ping != null && ping > 45 && hour >= 18 && hour <= 23) {
    hypotheses.push({
      claim: "Evening congestion is plausible",
      reasoning:
        "This test ran in the 18:00–23:00 window and latency is elevated. Neighbourhood-level contention is a common cause at this hour, but it cannot be confirmed from the browser.",
    });
  }
  if (jitter != null && jitter > 12) {
    hypotheses.push({
      claim: "A local link may be unstable",
      reasoning:
        "High jitter with otherwise usable throughput often points at Wi-Fi interference or a saturated uplink rather than the wider network.",
    });
  }
  if (download != null && download < 15 && upload != null && upload < 5) {
    hypotheses.push({
      claim: "A plan or profile limit may apply",
      reasoning:
        "Both directions are low together, which is consistent with a service tier limit or an active shaping policy — verify against your subscribed plan.",
    });
  }

  // History-derived comparison (only when we actually have past tests).
  let historyNote = null;
  if (history.length >= 3) {
    const avg = (key) => {
      const vals = history.map((h) => h[key]).filter((v) => typeof v === "number");
      return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
    };
    const avgDown = avg("download_mbps");
    const avgPing = avg("ping_ms");
    if (download != null && avgDown != null && avgDown > 0) {
      const delta = ((download - avgDown) / avgDown) * 100;
      if (delta <= -25) {
        findings.push({
          id: "below_history",
          title: "Slower than your recent average",
          severity: "moderate",
          evidence: [`${download.toFixed(1)} Mbps now vs ${avgDown.toFixed(1)} Mbps average of ${history.length} stored tests`],
          explanation: "This measurement is materially below your own baseline for this connection.",
          action: "Retest at the same time of day to confirm it is a persistent change rather than a one-off.",
        });
      }
      if (delta >= 25) {
        findings.push({
          id: "above_history",
          title: "Faster than your recent average",
          severity: "none",
          evidence: [`${download.toFixed(1)} Mbps now vs ${avgDown.toFixed(1)} Mbps average`],
          explanation: "The connection is performing better than its own recent baseline.",
          action: "Nothing to fix — keep this measurement as your reference point.",
        });
      }
    }
    if (ping != null && avgPing != null && ping > avgPing * 1.4 && ping > 40) {
      historyNote = `Latency is ${Math.round(((ping - avgPing) / avgPing) * 100)}% above your stored average of ${avgPing.toFixed(0)} ms.`;
    }
  }

  const severity = findings.reduce(
    (worst, f) => (SEVERITY_RANK[f.severity] > SEVERITY_RANK[worst] ? f.severity : worst),
    "none",
  );

  const measuredCount = [download, upload, ping, jitter].filter((v) => v != null).length;
  const confidence =
    measuredCount >= 4 && (metrics.latencySamples || 0) >= 6
      ? "high"
      : measuredCount >= 2
        ? "medium"
        : "low";

  const status =
    severity === "high" ? "degraded" : severity === "moderate" ? "attention" : measuredCount ? "healthy" : "unknown";

  const headline = !measuredCount
    ? "Not enough measurements yet"
    : findings.length === 0
      ? "Your connection looks healthy"
      : findings[0].title;

  const summary = !measuredCount
    ? "Run a network test so JIOPULSE has measurements to work from."
    : findings.length === 0
      ? `All measured metrics are within comfortable ranges on this ${context.connectionLabel || "connection"}. ${
          hypotheses.length ? "Minor variation is expected and no fault is indicated." : "No issue was detected."
        }`
      : `${findings.length} finding${findings.length > 1 ? "s" : ""} from ${measuredCount} measured metric${
          measuredCount > 1 ? "s" : ""
        }. ${findings[0].explanation}`;

  const recommendations = findings.length
    ? findings.filter((f) => f.severity !== "none").map((f) => f.action).slice(0, 4)
    : ["Keep periodic measurements so a change in performance is visible against your baseline."];

  if (score.weakest && findings.length) {
    recommendations.push(improvementFor(score.weakest.key));
  }

  return {
    score,
    quality: qualityLabel(score.score),
    status,
    severity,
    confidence,
    headline,
    summary,
    findings,
    hypotheses,
    recommendations: [...new Set(recommendations)].slice(0, 5),
    historyNote,
    measuredCount,
    hasData: measuredCount > 0,
  };
}