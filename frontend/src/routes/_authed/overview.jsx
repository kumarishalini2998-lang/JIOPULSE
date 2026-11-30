import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Activity, ArrowRight, FlaskConical, History, Sparkles } from "lucide-react";
import PageHeader from "@/components/kit/PageHeader";
import Panel from "@/components/kit/Panel";
import OverviewHero from "@/components/dashboard/OverviewHero";
import KpiGrid from "@/components/dashboard/KpiGrid";
import PerformanceChart from "@/components/dashboard/PerformanceChart";
import InsightsFeed from "@/components/dashboard/InsightsFeed";
import LatestDiagnosis from "@/components/dashboard/LatestDiagnosis";
import CommunityStrip from "@/components/dashboard/CommunityStrip";
import EmptyState from "@/components/kit/EmptyState";
import { useNetworkData } from "@/lib/useNetworkData";
import { visibleUnresolvedCount } from "@/lib/reportFilters";
import { averageMetrics, bucketSeries, buildInsights, stabilityPct, trendPct } from "@/lib/analytics";
import { computeScore } from "@/lib/score";
import { diagnose } from "@/lib/diagnosis";
import { connectionLabel } from "@/lib/constants";
import { fmtDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/overview")({
  head: () => ({ meta: [{ title: "Overview — JIOPULSE" }] }),
  component: OverviewPage,
});

export default function OverviewPage() {
  const { tests, reports, latest, hasReal, includeDemo, loading } = useNetworkData();
  const [greeting, setGreeting] = useState("Welcome");

  useEffect(() => {
    const hour = new Date().getHours();
    setGreeting(hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening");
  }, []);

  const scoped = tests;
  const comparable = useMemo(() => tests.filter((t) => t.source === latest?.source && t.connection_type === latest?.connection_type), [tests, latest]);
  const demoTestCount = tests.filter((t) => t.source === "demo").length;
  const demoReportCount = reports.filter((r) => r.source === "demo").length;
  const series = useMemo(() => bucketSeries(scoped, "7d"), [scoped]);
  const metrics = useMemo(() => averageMetrics(comparable.slice(0, 12)), [comparable]);
  const score = useMemo(
    () => computeScore({ download: metrics.download, upload: metrics.upload, ping: metrics.ping, jitter: metrics.jitter }),
    [metrics],
  );
  const latestScore = useMemo(() => computeScore({ download: latest?.download_mbps, upload: latest?.upload_mbps, ping: latest?.ping_ms, jitter: latest?.jitter_ms }), [latest]);
  const stability = useMemo(() => {
    return stabilityPct(comparable.slice(0, 20));
  }, [comparable]);
  const deltas = useMemo(
    () => ({
      download: trendPct(series, "download"),
      upload: trendPct(series, "upload"),
      ping: trendPct(series, "ping"),
      score: trendPct(series, "score"),
      issues: null,
      stability: null,
    }),
    [series],
  );
  const insights = useMemo(() => buildInsights(scoped, reports, 168), [scoped, reports]);
  const diagnosis = useMemo(
    () =>
      diagnose(
        {
          download: latest?.download_mbps,
          upload: latest?.upload_mbps,
          ping: latest?.ping_ms,
          jitter: latest?.jitter_ms,
          requestFailurePct: latest?.request_failure_pct,
          latencySamples: latest?.latency_samples,
        },
        comparable.filter((t) => t.id !== latest?.id).slice(0, 10),
        { connectionLabel: connectionLabel(latest?.connection_type) },
      ),
    [latest, comparable],
  );

  const activeIssues = useMemo(
    () => visibleUnresolvedCount(reports),
    [reports],
  );

  const sourceTag = comparable.some((t) => t.source === "demo") ? "demo" : "live";

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <PageHeader
          eyebrow="Command centre"
          title="Overview"
          subtitle="Your available network experience, measured and explained."
        />
      </div>

      {includeDemo && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-warning/25 bg-warning/[0.06] px-3.5 py-2.5">
          <FlaskConical className="h-3.5 w-3.5 shrink-0 text-warning" />
          <p className="text-[11.5px] leading-snug text-muted-foreground">
            {hasReal
              ? `${demoTestCount} simulated tests and ${demoReportCount} simulated reports are included when available; mixed charts are not real-only.`
              : `No real measurements yet — ${demoTestCount} simulated tests and ${demoReportCount} simulated reports are included.`}
          </p>
          <Link to="/speed-test" className="ml-auto shrink-0 text-[11.5px] font-semibold text-accent hover:underline">
            Run a real test
          </Link>
        </div>
      )}

      <OverviewHero
        latest={latest}
        score={latestScore}
        greeting={greeting}
        connectionType={latest?.connection_type}
        usingDemo={latest?.source === "demo"}
      />

      <div className="mt-2.5">
        <KpiGrid
          metrics={metrics}
          series={series}
          deltas={deltas}
          issueCount={activeIssues}
          score={score}
          stability={stability}
          sourceTag={sourceTag}
          issueSourceTag={demoReportCount > 0 ? "demo" : "user"}
        />
      </div>

      <div className="mt-2.5 grid gap-2.5 xl:grid-cols-[1.9fr_1fr]">
        <Panel
          title="Network performance"
          subtitle="Bucketed tests (including simulated data when enabled)"
          icon={Activity}
          action={
            <Link to="/analytics" className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-accent hover:underline">
              Analytics <ArrowRight className="h-3 w-3" />
            </Link>
          }
        >
          <PerformanceChart tests={scoped} defaultRange="7d" height={250} />
        </Panel>

        <Panel
          title="Your network insights"
          subtitle="Rule-based summaries of available tests and reports"
          icon={Sparkles}
          action={<span className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">Rules</span>}
        >
          <InsightsFeed insights={insights} />
        </Panel>
      </div>

      <div className="mt-2.5 grid gap-2.5 xl:grid-cols-[1.9fr_1fr]">
        <Panel
          title="Latest diagnosis"
          subtitle={latest ? `Based on ${fmtDateTime(latest.created_date)}` : "No measurement yet"}
          icon={Activity}
          action={
            <Link to="/diagnosis" className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-accent hover:underline">
              Diagnose <ArrowRight className="h-3 w-3" />
            </Link>
          }
        >
          {latest ? (
            <LatestDiagnosis diagnosis={diagnosis} test={latest} usingDemo={latest?.source === "demo"} />
          ) : (
            <EmptyState
              title="Nothing measured yet"
              description="Run a network test to generate a diagnosis from real evidence."
              className="py-8"
            />
          )}
        </Panel>

        <Panel
          title="Recent activity"
          subtitle="Recent stored tests (including demo when enabled)"
          icon={History}
          action={
            <Link to="/history" className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-accent hover:underline">
              History <ArrowRight className="h-3 w-3" />
            </Link>
          }
        >
          {loading ? (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-11 animate-pulse rounded-lg bg-secondary/60" />
              ))}
            </div>
          ) : tests.length ? (
            <ul className="space-y-1.5">
              {tests.slice(0, 4).map((t) => (
                <li key={t.id} className="flex items-center gap-2 rounded-lg border border-border/50 bg-secondary/30 px-2.5 py-2">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 shrink-0 rounded-full",
                      (t.score ?? 0) >= 75 ? "bg-success" : (t.score ?? 0) >= 50 ? "bg-warning" : "bg-critical",
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11.5px] font-semibold text-foreground">
                      {t.download_mbps != null ? `${t.download_mbps.toFixed(1)} Mbps` : "Partial test"}
                      <span className="ml-1.5 font-normal text-muted-foreground">
                        {t.ping_ms != null ? `${Math.round(t.ping_ms)} ms` : ""}
                      </span>
                    </p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      {t.connection_type ? connectionLabel(t.connection_type) : "Network"} · {fmtDateTime(t.created_date)}
                    </p>
                  </div>
                  <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                    {t.source === "demo" ? "DEMO" : t.score != null ? t.score : "—"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No tests stored" description="Your saved measurements will appear here." className="py-8" />
          )}
        </Panel>
      </div>

      <div className="mt-2.5">
        <CommunityStrip reports={reports} />
      </div>
    </div>
  );
}