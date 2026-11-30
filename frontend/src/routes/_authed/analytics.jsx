import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Activity, BarChart3, Clock, FlaskConical, PieChart, Sparkles, TrendingUp } from "lucide-react";
import PageHeader from "@/components/kit/PageHeader";
import Panel from "@/components/kit/Panel";
import SegmentedControl from "@/components/kit/SegmentedControl";
import SourceTag from "@/components/kit/SourceTag";
import TrendChart from "@/components/analytics/TrendChart";
import HourHeatmap from "@/components/analytics/HourHeatmap";
import IssueDonut from "@/components/analytics/IssueDonut";
import AreaComparison from "@/components/analytics/AreaComparison";
import InsightsFeed from "@/components/dashboard/InsightsFeed";
import { useNetworkData } from "@/lib/useNetworkData";
import { analyticsAPI } from "@/api/restClient";
import {
  areaStats,
  averageMetrics,
  buildInsights,
  hourlyProfile,
  stabilityPct,
  withinRange,
} from "@/lib/analytics";
import { fmtMs, fmtSpeed } from "@/lib/format";
import { computeScore } from "@/lib/score";
import { connectionLabel } from "@/lib/constants";

const RANGES = [
  { value: "7d", label: "7 days", hours: 168 },
  { value: "30d", label: "30 days", hours: 720 },
  { value: "90d", label: "90 days", hours: 2160 },
];

export const Route = createFileRoute("/_authed/analytics")({
  head: () => ({ meta: [{ title: "Analytics — JIOPULSE" }] }),
  component: AnalyticsPage,
});

function StatTile({ label, value, unit, delta, invert, hint }) {
  return (
    <div className="rounded-xl border border-border/60 bg-secondary/25 px-3 py-2.5">
      <p className="mono-label">{label}</p>
      <p className="telemetry mt-0.5 font-display text-[19px] font-extrabold text-foreground">
        {value}
        {unit && <span className="ml-1 text-[10px] font-semibold text-muted-foreground">{unit}</span>}
      </p>
      <p className={`mt-0.5 text-[10px] font-medium ${delta == null ? "text-muted-foreground" : (invert ? delta < 0 : delta > 0) ? "text-success" : "text-critical"}`}>
        {delta == null ? hint || "No trend yet" : `${delta > 0 ? "+" : ""}${delta}% vs start of period`}
      </p>
    </div>
  );
}

function AnalyticsPage() {
  const { tests, reports, includeDemo, loading, error } = useNetworkData({ testLimit: 500, reportLimit: 500 });
  const [server, setServer] = useState({ summary: null, trends: null, comparison: null, error: null });
  const [range, setRange] = useState("30d");
  const hours = RANGES.find((r) => r.value === range)?.hours || 720;
  useEffect(() => {
    let active = true;
    setServer({ summary: null, trends: null, comparison: null, error: null });
    Promise.all([analyticsAPI.summary(), analyticsAPI.trends(hours / 24), analyticsAPI.areaComparison()])
      .then(([summary, trends, comparison]) => {
        if (active) setServer({ summary, trends, comparison, error: null });
      })
      .catch((err) => {
        if (active) setServer({ summary: null, trends: null, comparison: null, error: err });
      });
    return () => { active = false; };
  }, [hours]);

  const scopedTests = useMemo(() => withinRange(tests, hours), [tests, hours]);
  const scopedReports = useMemo(() => withinRange(reports, hours, "occurred_at"), [reports, hours]);

  const metrics = useMemo(() => averageMetrics(scopedTests), [scopedTests]);
  const demoTests = scopedTests.filter((t) => t.source === "demo").length;
  const demoReports = scopedReports.filter((r) => r.source === "demo").length;
  const score = useMemo(
    () => computeScore({ download: metrics.download, upload: metrics.upload, ping: metrics.ping, jitter: metrics.jitter }),
    [metrics],
  );
  const dominantNetwork = useMemo(() => {
    const counts = {};
    scopedTests.forEach((t) => {
      counts[t.connection_type] = (counts[t.connection_type] || 0) + 1;
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
  }, [scopedTests]);
  const stability = useMemo(() => {
    const same = scopedTests.filter((t) => t.connection_type === dominantNetwork);
    return stabilityPct(same);
  }, [scopedTests, dominantNetwork]);
  const profile = useMemo(() => hourlyProfile(scopedTests), [scopedTests]);
  const areas = useMemo(() => areaStats(scopedReports.filter((r) => r.source !== "demo" && ["approved", "resolved"].includes(r.status))), [scopedReports]);
  const insights = useMemo(() => buildInsights(scopedTests, scopedReports, hours), [scopedTests, scopedReports, hours]);

  const ordered = useMemo(
    () => [...scopedTests].sort((a, b) => new Date(a.created_date) - new Date(b.created_date)),
    [scopedTests],
  );
  const deltas = useMemo(() => {
    const first = ordered[0];
    const last = ordered[ordered.length - 1];
    const pct = (a, b) => (typeof a === "number" && typeof b === "number" && a ? Math.round(((b - a) / a) * 1000) / 10 : null);
    return {
      download: pct(first?.download_mbps, last?.download_mbps),
      upload: pct(first?.upload_mbps, last?.upload_mbps),
      ping: pct(first?.ping_ms, last?.ping_ms),
      score: pct(first?.score, last?.score),
    };
  }, [ordered]);

  return (
    <div>
      <PageHeader
        eyebrow="Compare"
        title="Advanced network analytics"
        subtitle="Server real-only summary plus browser charts calculated from the newest 500 tests and visible community reports. Demo records are labelled."
        actions={
          <>
            {demoTests > 0 && <SourceTag kind="demo" label={`${demoTests} demo tests`} />}
            {demoReports > 0 && <SourceTag kind="demo" label={`${demoReports} demo reports`} />}
            <SegmentedControl options={RANGES.map((r) => ({ value: r.value, label: r.label }))} value={range} onChange={setRange} size="md" />
          </>
        }
      />

      {demoTests > 0 && !scopedTests.some((t) => t.source !== "demo") && (
        <div className="mb-2.5 flex items-center gap-2 rounded-xl border border-warning/25 bg-warning/[0.06] px-3.5 py-2.5">
          <FlaskConical className="h-3.5 w-3.5 shrink-0 text-warning" />
          <p className="text-[11.5px] text-muted-foreground">
            No real measurements in this period — these analytics use simulated demo tests.
          </p>
        </div>
      )}

      {error && <p role="alert" className="mb-2 text-sm text-warning">Measurement or community feed unavailable: {error.message}</p>}
      {server.error && <p role="alert" className="mb-2 text-sm text-warning">Server analytics unavailable: {server.error.message}</p>}
      {loading && <p className="mb-2 text-sm text-muted-foreground">Loading measurements…</p>}
      <Panel title="Server analytics" subtitle="Authenticated real measurements only; trends cover the selected period, totals and ISP/server labels cover all time." icon={Activity}>
        {server.summary ? (
          <div className="grid gap-2 sm:grid-cols-3">
            <p className="text-xs">All-time real tests: <strong>{server.summary.total_tests}</strong> · Avg download: <strong>{server.summary.avg_download} Mbps</strong></p>
            <p className="text-xs">Days with measurements: <strong>{server.trends?.trends?.length ?? 0}</strong> · Tests in period: <strong>{server.trends?.trends?.reduce((n, day) => n + day.test_count, 0) ?? 0}</strong></p>
            <p className="text-xs">ISP/server groups: <strong>{server.comparison?.areas?.length ?? 0}</strong> (not geographic areas)</p>
          </div>
        ) : <p className="text-xs text-muted-foreground">{server.error ? "Server summary unavailable." : "Loading server summary…"}</p>}
      </Panel>
      <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        <StatTile label="Tests" value={metrics.count} unit="" hint={`${range} window`} />
        <StatTile label="Avg download" value={metrics.download != null ? fmtSpeed(metrics.download) : "—"} unit="Mbps" delta={deltas.download} />
        <StatTile label="Avg upload" value={metrics.upload != null ? fmtSpeed(metrics.upload) : "—"} unit="Mbps" delta={deltas.upload} />
        <StatTile label="Avg latency" value={metrics.ping != null ? fmtMs(metrics.ping) : "—"} unit="ms" delta={deltas.ping} invert />
        <StatTile label="Avg score" value={metrics.score != null ? Math.round(metrics.score) : "—"} unit="/100" delta={deltas.score} />
        <StatTile label="Stability" value={stability != null ? stability : "—"} unit="%" hint="From latency variance" />
      </div>

      <div className="mt-2.5 grid gap-2.5 xl:grid-cols-[1.9fr_1fr]">
        <Panel title="Performance trend" subtitle={`Bucketed averages across the last ${range.replace("d", " days")}`} icon={TrendingUp}>
          <TrendChart tests={scopedTests} range={range} height={280} />
        </Panel>

        <Panel title="Rule-based insights" subtitle="Rule-based summaries from available data" icon={Sparkles}>
          <InsightsFeed insights={insights} />
          <p className="mt-3 border-t border-border/50 pt-2.5 text-[10px] leading-relaxed text-muted-foreground">
            Insights are rule-based summaries of stored measurements and community reports. They never assert an operator-side
            cause.
          </p>
        </Panel>
      </div>

      <div className="mt-2.5 grid gap-2.5 xl:grid-cols-2">
        <Panel title="Time-of-day profile" subtitle="Average download by hour of day" icon={Clock}>
          <HourHeatmap profile={profile} metric="download" />
          <p className="mt-3 text-[10.5px] leading-relaxed text-muted-foreground">
            Hover or tap a cell for the exact average. Empty cells mean no measurement in that hour — they are never filled in.
          </p>
        </Panel>

        <Panel title="Issue distribution" subtitle="Visible community reports in this period" icon={PieChart}>
          <IssueDonut reports={scopedReports} />
        </Panel>
      </div>

      <div className="mt-2.5 grid gap-2.5 xl:grid-cols-2">
        <Panel title="Area comparison" subtitle="Approved non-demo report volume by coarse area" icon={BarChart3}>
          <AreaComparison areas={areas} />
        </Panel>

        <Panel
          title="Stability analysis"
          subtitle={dominantNetwork && scopedTests.filter((t) => t.connection_type === dominantNetwork).length >= 2 ? `Latency consistency on ${connectionLabel(dominantNetwork)}` : "Latency consistency for the most tested network"}
          icon={Activity}
        >
          <div className="flex items-center gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-4 border-accent/30 bg-accent/[0.06]">
              <span className="telemetry font-display text-[22px] font-extrabold text-foreground">{stability ?? "—"}</span>
            </div>
            <div>
              <p className="text-[12.5px] font-semibold text-foreground">
                {stability == null
                  ? "Not enough tests to judge stability"
                  : stability >= 80
                    ? "Consistent connection"
                    : stability >= 55
                      ? "Noticeable variation"
                      : "Highly variable connection"}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                {stability == null
                  ? "Stability needs at least two stored tests with latency for this network."
                  : `Index of ${stability}/100 derived from the coefficient of variation of latency plus average jitter across ${(scopedTests.filter((t) => t.connection_type === dominantNetwork)).length} test(s).`}
              </p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-border/60 bg-secondary/25 px-2.5 py-2">
              <p className="mono-label">Avg jitter</p>
              <p className="telemetry mt-0.5 text-[13px] font-bold text-foreground">
                {metrics.jitter != null ? `${fmtMs(metrics.jitter)} ms` : "—"}
              </p>
            </div>
            <div className="rounded-lg border border-border/60 bg-secondary/25 px-2.5 py-2">
              <p className="mono-label">Weakest metric</p>
              <p className="mt-0.5 truncate text-[12px] font-bold text-foreground">{score.weakest?.label || "—"}</p>
            </div>
          </div>
        </Panel>
      </div>

      {includeDemo && (
        <p className="mt-3 px-1 text-[10.5px] text-muted-foreground">
          Demo records are included when enabled ({demoTests} tests, {demoReports} reports in this period). Turn off demo mode in Settings for real-only data.
        </p>
      )}
    </div>
  );
}