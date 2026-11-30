import { ISSUE_CATEGORIES } from "./constants.js";

const DAY = 86400000;

export function withinRange(items, hours, field = "created_date") {
  const now = Date.now();
  const cutoff = now - hours * 3600000;
  return items.filter((i) => {
    const t = new Date(i[field]).getTime();
    return Number.isFinite(t) && t >= cutoff && t <= now;
  });
}

const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);

export function averageMetrics(tests = []) {
  const pick = (key) => avg(tests.map((t) => t[key]).filter(Number.isFinite));
  return {
    download: pick("download_mbps"),
    upload: pick("upload_mbps"),
    ping: pick("ping_ms"),
    jitter: pick("jitter_ms"),
    score: pick("score"),
    count: tests.length,
  };
}

const RANGE_CONFIG = {
  "24h": { buckets: 24, unit: "hour" },
  "7d": { buckets: 7, unit: "day" },
  "30d": { buckets: 30, unit: "day" },
  "90d": { buckets: 13, unit: "week" },
};

function bucketLabel(date, unit) {
  if (unit === "hour") {
    return date.toLocaleTimeString("en-IN", { hour: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });
  }
  if (unit === "week") {
    return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", timeZone: "Asia/Kolkata" });
  }
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", timeZone: "Asia/Kolkata" });
}

/**
 * Fixed-width time buckets with averaged metrics. Empty buckets stay in place
 * with null values so the chart shows real gaps instead of a smoothed line.
 */
export function bucketSeries(tests = [], range = "7d") {
  const cfg = RANGE_CONFIG[range] || RANGE_CONFIG["7d"];
  const now = Date.now();
  const spanMs = cfg.unit === "hour" ? 3600000 : cfg.unit === "day" ? DAY : DAY * 7;

  const buckets = [];
  for (let i = cfg.buckets - 1; i >= 0; i -= 1) {
    const end = now - i * spanMs;
    const start = end - spanMs;
    const inBucket = tests.filter((t) => {
      const ts = new Date(t.created_date).getTime();
      return ts > start && ts <= end;
    });
    const m = averageMetrics(inBucket);
    buckets.push({
      key: `${start}`,
      label: bucketLabel(new Date(end), cfg.unit),
      download: m.download != null ? Math.round(m.download * 10) / 10 : null,
      upload: m.upload != null ? Math.round(m.upload * 10) / 10 : null,
      ping: m.ping != null ? Math.round(m.ping) : null,
      jitter: m.jitter != null ? Math.round(m.jitter * 10) / 10 : null,
      score: m.score != null ? Math.round(m.score) : null,
      count: m.count,
    });
  }
  return buckets;
}

export function hourlyProfile(tests = []) {
  const buckets = Array.from({ length: 24 }, (_, hour) => ({ hour, values: [], pings: [] }));
  tests.forEach((t) => {
    const d = new Date(t.created_date);
    if (Number.isNaN(d.getTime())) return;
    const h = Number(d.toLocaleString("en-US", { hour: "2-digit", hour12: false, timeZone: "Asia/Kolkata" }));
    if (Number.isFinite(h) && buckets[h]) {
      if (Number.isFinite(t.download_mbps)) buckets[h].values.push(t.download_mbps);
      if (Number.isFinite(t.ping_ms)) buckets[h].pings.push(t.ping_ms);
    }
  });
  return buckets.map((b) => ({
    hour: b.hour,
    label: `${String(b.hour).padStart(2, "0")}:00`,
    download: b.values.length ? Math.round(avg(b.values) * 10) / 10 : null,
    ping: b.pings.length ? Math.round(avg(b.pings)) : null,
    count: b.values.length,
  }));
}

export function issueDistribution(reports = []) {
  return ISSUE_CATEGORIES.map((c) => ({
    key: c.value,
    label: c.label,
    value: reports.filter((r) => r.issue_category === c.value).length,
  })).filter((c) => c.value > 0);
}

const CHART_COLORS = ["#20D4F2", "#1677FF", "#24D18A", "#F5B942", "#F15B68", "#9B8AFB", "#64748B"];

export function issueChartData(reports = []) {
  return issueDistribution(reports).map((c, i) => ({ ...c, fill: CHART_COLORS[i % CHART_COLORS.length] }));
}

/**
 * Groups reports into coarse areas. Areas with fewer than `minCount` reports are
 * suppressed so no single report can be traced back to a person.
 */
export function areaStats(reports = [], minCount = 3) {
  const groups = new Map();
  reports.forEach((r) => {
    // Stored coordinates are rounded to 0.01° by the API. Never merge
    // distinct cells just because they share a display label.
    const lat = r.latitude;
    const lng = r.longitude;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return;
    const key = `${lat.toFixed(2)}_${lng.toFixed(2)}`;
    if (!groups.has(key)) {
      groups.set(key, { cell: key, reports: [], lat: [], lng: [] });
    }
    const g = groups.get(key);
    g.reports.push(r);
    g.lat.push(lat);
    g.lng.push(lng);
  });

  return [...groups.values()]
    .map((g) => {
      const counts = {};
      g.reports.forEach((r) => {
        counts[r.issue_category] = (counts[r.issue_category] || 0) + 1;
      });
      const mostCommon = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || "other";
      const highCount = g.reports.filter((r) => r.severity === "high").length;
      const dates = g.reports.map((r) => new Date(r.occurred_at || r.created_date).getTime()).filter(Number.isFinite);

      return {
        area: g.reports.find((r) => r.source === "demo")?.area_label || g.cell,
        cell: g.cell,
        latitude: avg(g.lat),
        longitude: avg(g.lng),
        count: g.reports.length,
        mostCommon,
        counts,
        highCount,
        severityRatio: highCount / g.reports.length,
        from: dates.length ? new Date(Math.min(...dates)).toISOString() : null,
        to: dates.length ? new Date(Math.max(...dates)).toISOString() : null,
        reports: g.reports,
        suppressed: g.reports.length < Math.max(3, minCount),
      };
    })
    .filter((a) => !a.suppressed)
    .sort((a, b) => b.count - a.count);
}

export function trendPct(series, key) {
  const values = series.map((s) => s[key]).filter((v) => typeof v === "number");
  if (values.length < 2) return null;
  const first = values[0];
  const last = values[values.length - 1];
  if (!first) return null;
  return Math.round(((last - first) / first) * 1000) / 10;
}

export function stabilityPct(tests = []) {
  const pings = tests.map((t) => t.ping_ms).filter(Number.isFinite);
  const jitters = tests.map((t) => t.jitter_ms).filter(Number.isFinite);
  if (pings.length < 2) return null;
  const mean = avg(pings);
  const variance = pings.reduce((s, v) => s + (v - mean) ** 2, 0) / pings.length;
  const cv = mean ? Math.sqrt(variance) / mean : 0;
  const jitterPenalty = jitters.length ? avg(jitters) * 0.6 : 0;
  return Math.max(0, Math.min(100, Math.round(100 - cv * 120 - jitterPenalty)));
}

export function buildInsights(tests = [], reports = [], rangeHours = 168) {
  const scoped = withinRange(tests, rangeHours);
  const insights = [];
  if (!scoped.length) {
    return [
      {
        tone: "muted",
        title: "More measurements needed",
        body: "There is not enough stored data in this period to describe a trend reliably. Run a few tests across different times of day.",
      },
    ];
  }

  const profile = hourlyProfile(scoped).filter((p) => p.count > 0);
  if (profile.length >= 3) {
    const worst = profile.reduce((w, p) => (p.ping > (w.ping ?? -1) ? p : w), profile[0]);
    const best = profile.reduce((b, p) => (p.ping < (b.ping ?? Infinity) ? p : b), profile[0]);
    if (worst.ping && best.ping && worst.ping > best.ping * 1.35) {
      insights.push({
        tone: "warning",
        title: `Latency peaks around ${worst.label}`,
        body: `Average latency is ${worst.ping} ms at ${worst.label} versus ${best.ping} ms at ${best.label} — a ${Math.round(
          ((worst.ping - best.ping) / best.ping) * 100,
        )}% swing across the day.`,
      });
    }
  }

  const m = averageMetrics(scoped);
  const latest = [...scoped].sort((a, b) => new Date(b.created_date) - new Date(a.created_date))[0];
  if (latest && m.download && typeof latest.download_mbps === "number") {
    const delta = ((latest.download_mbps - m.download) / m.download) * 100;
    if (Math.abs(delta) >= 12) {
      insights.push({
        tone: delta < 0 ? "warning" : "success",
        title: delta < 0 ? "Latest download is below your average" : "Latest download is above your average",
        body: `The most recent test measured ${latest.download_mbps.toFixed(1)} Mbps against a ${m.download.toFixed(
          1,
        )} Mbps average across ${scoped.length} tests.`,
      });
    }
  }

  const stability = stabilityPct(scoped);
  if (stability != null) {
    insights.push({
      tone: stability >= 80 ? "success" : stability >= 55 ? "warning" : "critical",
      title: stability >= 80 ? "Connection stability held up" : "Stability varied between tests",
      body: `Latency variance across ${scoped.length} stored test${scoped.length > 1 ? "s" : ""} gives a stability index of ${stability}/100.`,
    });
  }

  const areas = areaStats(withinRange(reports.filter((r) => r.source !== "demo" && ["approved", "resolved"].includes(r.status)), rangeHours, "occurred_at"), 3).slice(0, 1);
  if (areas.length) {
    insights.push({
      tone: "muted",
      title: `Most reported area: ${areas[0].area}`,
      body: `${areas[0].count} community report${areas[0].count > 1 ? "s" : ""} in this dataset, most often about ${
        areas[0].mostCommon.replace(/_/g, " ")
      }.`,
    });
  }

  return insights.slice(0, 4);
}