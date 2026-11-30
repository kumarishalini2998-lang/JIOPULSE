/**
 * JIOPULSE Network Experience Score — documented, deterministic scoring.
 *
 * Each available metric is converted to a 0-100 subscore using a piecewise-linear
 * curve (interpolated between the anchor points below), then combined with fixed
 * weights. Weights are renormalised across whichever metrics were actually
 * measured, so a missing metric never silently becomes a zero.
 *
 *   Download   30%   throughput ceiling matters most for streaming / large files
 *   Latency    25%   drives responsiveness in calls, gaming and browsing
 *   Upload     20%   video calls, cloud sync, backups
 *   Jitter     15%   consistency of latency; high jitter breaks real-time media
 *   Stability  10%   derived from jitter and packet loss when measurable
 *
 * Packet loss cannot be measured from a browser, so it is reported as
 * unavailable rather than estimated.
 */

const CURVES = {
  download: [
    [0, 0], [1, 8], [2, 20], [5, 40], [10, 55], [25, 70],
    [50, 82], [100, 92], [250, 100], [1000, 100],
  ],
  upload: [
    [0, 0], [0.5, 8], [1, 18], [2, 30], [5, 48], [10, 62],
    [25, 78], [50, 90], [100, 100],
  ],
  // lower is better — input is the measured value, curve read left to right
  ping: [
    [0, 100], [10, 100], [20, 99], [30, 92], [50, 80], [80, 62],
    [120, 45], [200, 25], [400, 10], [800, 0],
  ],
  jitter: [
    [0, 100], [2, 100], [5, 88], [10, 72], [20, 50], [40, 28], [80, 10], [150, 0],
  ],
};

const WEIGHTS = { download: 0.3, upload: 0.2, ping: 0.25, jitter: 0.15, stability: 0.1 };

const LABELS = {
  download: "Download performance",
  upload: "Upload performance",
  ping: "Latency",
  jitter: "Jitter",
  stability: "Connection stability",
};

export const QUALITY_LEVELS = [
  { min: 90, label: "Excellent", tone: "excellent" },
  { min: 75, label: "Good", tone: "good" },
  { min: 50, label: "Fair", tone: "fair" },
  { min: 25, label: "Poor", tone: "poor" },
  { min: 0, label: "Very poor", tone: "verypoor" },
];

function interpolate(points, value) {
  if (!Number.isFinite(value)) return null;
  if (value <= points[0][0]) return points[0][1];
  const last = points[points.length - 1];
  if (value >= last[0]) return last[1];
  for (let i = 1; i < points.length; i += 1) {
    const [x1, y1] = points[i];
    const [x0, y0] = points[i - 1];
    if (value <= x1) {
      const t = (value - x0) / (x1 - x0 || 1);
      return y0 + (y1 - y0) * t;
    }
  }
  return last[1];
}

const clamp = (n) => Math.max(0, Math.min(100, n));
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);

export function scoreTone(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "none";
  return QUALITY_LEVELS.find((l) => value >= l.min)?.tone || "verypoor";
}

export function qualityLabel(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "No data";
  return QUALITY_LEVELS.find((l) => value >= l.min)?.label || "Very poor";
}

/**
 * @param {{download?:number, upload?:number, ping?:number, jitter?:number, packetLoss?:number}} metrics
 */
export function computeScore(metrics = {}) {
  const download = num(metrics.download);
  const upload = num(metrics.upload);
  const ping = num(metrics.ping);
  const jitter = num(metrics.jitter);
  const packetLoss = num(metrics.packetLoss);

  const subscores = {};
  if (download != null) subscores.download = clamp(interpolate(CURVES.download, download));
  if (upload != null) subscores.upload = clamp(interpolate(CURVES.upload, upload));
  if (ping != null) subscores.ping = clamp(interpolate(CURVES.ping, ping));
  if (jitter != null) subscores.jitter = clamp(interpolate(CURVES.jitter, jitter));

  if (jitter != null || packetLoss != null) {
    const jitterPenalty = jitter != null ? Math.max(0, jitter - 4) * 1.1 : 0;
    const lossPenalty = packetLoss != null ? packetLoss * 9 : 0;
    subscores.stability = clamp(100 - jitterPenalty - lossPenalty);
  }

  const keys = Object.keys(subscores);
  if (!keys.length) {
    return {
      score: null,
      subscores: {},
      contributions: [],
      weakest: null,
      quality: "No data",
      tone: "none",
      basis: "Insufficient measurements to score this connection.",
    };
  }

  const totalWeight = keys.reduce((s, k) => s + WEIGHTS[k], 0);
  const score = keys.reduce((s, k) => s + subscores[k] * (WEIGHTS[k] / totalWeight), 0);

  const contributions = keys
    .map((k) => ({
      key: k,
      label: LABELS[k],
      subscore: Math.round(subscores[k]),
      weight: WEIGHTS[k] / totalWeight,
      points: (subscores[k] * WEIGHTS[k]) / totalWeight,
    }))
    .sort((a, b) => b.weight - a.weight);

  const weakest = contributions.reduce((w, c) => (c.subscore < w.subscore ? c : w), contributions[0]);

  return {
    score: Math.round(score),
    subscores,
    contributions,
    weakest,
    quality: qualityLabel(score),
    tone: scoreTone(score),
    basis: `Scored from ${keys.length} measured metric${keys.length > 1 ? "s" : ""}: ${keys
      .map((k) => LABELS[k].toLowerCase())
      .join(", ")}.`,
  };
}

export function improvementFor(weakestKey) {
  const map = {
    download: "Run the test on 5GHz Wi-Fi or ethernet, and check whether other devices are streaming.",
    upload: "Move closer to the router and pause cloud backups or uploads during calls.",
    ping: "Switch to a wired connection or a closer router position; latency is often a Wi-Fi hop issue.",
    jitter: "Reduce competing traffic and interference — jitter usually means an unstable local link.",
    stability: "Look for a flapping link: check cable, router load and the 19:00–23:00 peak window.",
  };
  return map[weakestKey] || "Collect a few more measurements to establish a reliable baseline.";
}