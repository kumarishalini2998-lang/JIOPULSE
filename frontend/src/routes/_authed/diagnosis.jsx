import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Brain, CircleAlert, Gauge, Lightbulb, ListChecks, ShieldCheck, Sparkles } from "lucide-react";
import PageHeader from "@/components/kit/PageHeader";
import Panel from "@/components/kit/Panel";
import ScoreDial from "@/components/kit/ScoreDial";
import ScoreBars from "@/components/kit/ScoreBars";
import SourceTag from "@/components/kit/SourceTag";
import EmptyState from "@/components/kit/EmptyState";
import FindingCard, { HypothesisList } from "@/components/diagnosis/FindingCard";
import AiPanel from "@/components/diagnosis/AiPanel";
import { Button } from "@/components/ui/button";
import { useNetworkData } from "@/lib/useNetworkData";
import { diagnose } from "@/lib/diagnosis";
import { diagnosisAPI } from "@/api/restClient";
import { serverDiagnosisView } from "@/lib/diagnosisView";
import { connectionLabel } from "@/lib/constants";
import { fmtDateTime, fmtMs, fmtSpeed } from "@/lib/format";
import { cn } from "@/lib/utils";

const SEVERITY_TONE = {
  none: "border-success/25 bg-success/[0.06] text-success",
  low: "border-success/25 bg-success/[0.06] text-success",
  moderate: "border-warning/25 bg-warning/[0.06] text-warning",
  high: "border-critical/25 bg-critical/[0.06] text-critical",
};

export const Route = createFileRoute("/_authed/diagnosis")({
  head: () => ({ meta: [{ title: "Rule-based Diagnosis — JIOPULSE" }] }),
  component: DiagnosisPage,
});

function DiagnosisPage() {
  const { tests, latest, error, loading } = useNetworkData({ testLimit: 500 });
  const [server, setServer] = useState({ testId: null, record: null, loading: false, error: null });
  const [selectedId, setSelectedId] = useState(null);
  const selected = tests.find((item) => item.id === selectedId) || latest;
  useEffect(() => {
    if (!selected || selected.source === "demo") return;
    let active = true;
    const testId = selected.id;
    setServer({ testId, record: null, loading: true, error: null });
    diagnosisAPI.create(testId)
      .then((record) => { if (active) setServer({ testId, record, loading: false, error: null }); })
      .catch((err) => { if (active) setServer({ testId, record: null, loading: false, error: err }); });
    return () => { active = false; };
  }, [selected?.id, selected?.source]);
  const diagnosis = selected?.source !== "demo" && server.testId === selected?.id ? serverDiagnosisView(server.record) : null;

  const history = useMemo(() => tests.filter((t) => t.id !== selected?.id && t.source === selected?.source && t.connection_type === selected?.connection_type).slice(0, 12), [tests, selected]);

  const metrics = useMemo(
    () => ({
      download: selected?.download_mbps,
      upload: selected?.upload_mbps,
      ping: selected?.ping_ms,
      jitter: selected?.jitter_ms,
      requestFailurePct: selected?.request_failure_pct,
      latencySamples: selected?.latency_samples,
      score: selected?.score,
    }),
    [selected],
  );

  const dx = useMemo(
    () => diagnose(metrics, history, { connectionLabel: connectionLabel(selected?.connection_type) }),
    [metrics, history, selected],
  );

  if (loading && !selected) return <Panel>Loading measurements…</Panel>;

  if (!selected) {
    return (
      <div>
        <PageHeader
          eyebrow="Understand"
          title="Network Diagnosis"
          subtitle="Server diagnosis for stored measurements, with supplementary browser-only guidance below."
        />
        {error && <p role="alert" className="mb-3 text-sm text-critical">Could not load your measurements: {error.message}</p>}
        <Panel>
          <EmptyState
            icon={Brain}
            title="No measurement to diagnose yet"
            description="Diagnosis is built from real measurements. Run a network test and JIOPULSE will analyse latency, throughput, jitter and stability."
            action={
              <Button asChild size="sm" className="h-9 gap-1.5 bg-primary px-3 text-[12px] font-semibold hover:bg-primary/90">
                <Link to="/speed-test">
                  <Gauge className="h-3.5 w-3.5" /> Run a network test
                </Link>
              </Button>
            }
          />
        </Panel>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Understand"
        title="Network Diagnosis"
        subtitle="Server diagnosis for stored measurements, with supplementary browser-only guidance below."
        actions={
          <>
            <SourceTag kind={selected.source === "demo" ? "demo" : "live"} />
            <span className="text-[11px] text-muted-foreground">{fmtDateTime(selected.created_date)}</span>
          </>
        }
      />

      <label className="mb-3 block text-xs text-muted-foreground">Measurement to diagnose
        <select className="mt-1 block w-full max-w-md rounded border border-border bg-secondary p-2 text-foreground" value={selected.id} onChange={(event) => setSelectedId(event.target.value)}>
          {tests.map((item) => <option key={item.id} value={item.id}>{fmtDateTime(item.created_date)} · {item.source === "demo" ? "DEMO" : "MEASURED"} · {connectionLabel(item.connection_type)}</option>)}
        </select>
      </label>
      {error && <p role="alert" className="mb-3 text-sm text-warning">Some data could not load: {error.message}</p>}
      {selected.source !== "demo" && (
        <Panel title="Stored-test diagnosis" subtitle="Server rule engine result for this exact measurement; local breakdown below is supplementary" icon={Brain}>
          {server.testId !== selected.id || server.loading ? <p className="text-xs">Diagnosing this measurement…</p> : server.error ? (
            <p role="alert" className="text-xs text-critical">Server diagnosis unavailable: {server.error.message}. The breakdown below is browser-only guidance.</p>
          ) : diagnosis && (
            <div className="space-y-2 text-xs">
              <p className="font-semibold capitalize">{diagnosis.condition} · {diagnosis.severity} severity · confidence {diagnosis.confidence == null ? "not stated" : `${Math.round(diagnosis.confidence * 100)}%`}</p>
              {diagnosis.allConditions.length > 1 && <p>Also detected: {diagnosis.allConditions.slice(1).join(", ")}</p>}
              {Object.entries(diagnosis.explanations).map(([key, value]) => <p key={key} className="text-muted-foreground">{key.replace(/_/g, " ")}: {typeof value === "string" ? value : JSON.stringify(value)}</p>)}
              <ul className="list-disc pl-5">{diagnosis.recommendations.map((item, i) => <li key={i}>{typeof item === "string" ? item : JSON.stringify(item)}</li>)}</ul>
              <details><summary>Server evidence</summary><pre className="overflow-auto whitespace-pre-wrap">{JSON.stringify(diagnosis.evidence, null, 2)}</pre></details>
            </div>
          )}
        </Panel>
      )}
      <div className="grid gap-2.5 xl:grid-cols-[1.75fr_1fr]">
        <div className="space-y-2.5">
          <section className={cn("panel border p-4 sm:p-5", SEVERITY_TONE[dx.severity])}>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="shrink-0">
                <ScoreDial value={dx.score.score} size={132} label="Score" caption={dx.quality} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded border border-current/30 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider">
                    {dx.severity === "none" ? "No issue" : `${dx.severity} severity`}
                  </span>
                  <span className="font-mono text-[9.5px] uppercase tracking-widest text-muted-foreground">
                    Evidence {dx.confidence}
                  </span>
                  <span className="font-mono text-[9.5px] uppercase tracking-widest text-muted-foreground">
                    {dx.measuredCount} metrics
                  </span>
                </div>
                <h2 className="mt-2 font-display text-[19px] font-extrabold leading-tight tracking-tight text-foreground">
                  {dx.headline}
                </h2>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">{dx.summary}</p>
                {dx.historyNote && (
                  <p className="mt-1.5 text-[11.5px] font-medium text-warning">{dx.historyNote}</p>
                )}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border/40 pt-3 sm:grid-cols-4">
              {[
                { label: "Download", value: selected.download_mbps != null ? `${fmtSpeed(selected.download_mbps)} Mbps` : "—" },
                { label: "Upload", value: selected.upload_mbps != null ? `${fmtSpeed(selected.upload_mbps)} Mbps` : "—" },
                { label: "Latency", value: selected.ping_ms != null ? `${fmtMs(selected.ping_ms)} ms` : "—" },
                { label: "Jitter", value: selected.jitter_ms != null ? `${fmtMs(selected.jitter_ms)} ms` : "—" },
              ].map((m) => (
                <div key={m.label}>
                  <p className="mono-label">{m.label}</p>
                  <p className="telemetry mt-0.5 text-[13px] font-bold text-foreground">{m.value}</p>
                </div>
              ))}
            </div>
          </section>

          <Panel
            title="Supplementary browser-only breakdown"
            subtitle="Supplementary browser-only rules: evidence → possible explanation → recommended action"
            icon={ListChecks}
          >
            {dx.findings.length ? (
              <div className="space-y-2.5">
                {dx.findings.map((f, i) => (
                  <FindingCard key={f.id} finding={f} index={i} />
                ))}
              </div>
            ) : (
              <div className="flex items-start gap-2.5 rounded-xl border border-success/25 bg-success/[0.06] p-3.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                <div>
                  <p className="text-[12.5px] font-semibold text-foreground">No issue detected in the measured metrics</p>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted-foreground">
                    No issue was found among the available measurements. Missing metrics cannot be assessed. Keep periodic
                    measurements so a change is visible against your baseline.
                  </p>
                </div>
              </div>
            )}
          </Panel>

          {dx.hypotheses.length > 0 && (
            <Panel title="What cannot be confirmed" subtitle="Hypotheses only — never presented as faults" icon={CircleAlert}>
              <HypothesisList hypotheses={dx.hypotheses} />
            </Panel>
          )}

          <div className="xl:hidden">
            <AiPanel
              metrics={metrics}
              findings={dx.findings}
              connectionType={connectionLabel(selected.connection_type)}
              historyNote={dx.historyNote}
              test={selected}
              severity={dx.severity}
              confidence={dx.confidence}
            />
          </div>
        </div>

        <div className="space-y-2.5">
          <Panel title="Metric contribution" subtitle="How each measurement shaped the score" icon={Sparkles}>
            <ScoreBars contributions={dx.score.contributions} />
            <p className="mt-3 border-t border-border/50 pt-2.5 text-[10.5px] leading-relaxed text-muted-foreground">
              {dx.score.basis}
            </p>
            {dx.score.weakest && (
              <div className="mt-2.5 rounded-lg border border-warning/25 bg-warning/[0.05] px-2.5 py-2">
                <p className="mono-label">Weakest metric</p>
                <p className="mt-0.5 text-[11.5px] font-semibold text-foreground">
                  {dx.score.weakest.label} · {dx.score.weakest.subscore}/100
                </p>
              </div>
            )}
          </Panel>

          <Panel title="Local recommended actions" subtitle="Supplementary browser-only suggestions" icon={Lightbulb}>
            <ul className="space-y-2">
              {dx.recommendations.map((r) => (
                <li key={r} className="flex gap-2 text-[11.5px] leading-relaxed text-muted-foreground">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" />
                  {r}
                </li>
              ))}
            </ul>
            {selected.source === "demo" && (
              <p className="mt-3 rounded-lg border border-warning/25 bg-warning/[0.05] px-2.5 py-2 text-[10.5px] leading-snug text-muted-foreground">
                This diagnosis is based on a simulated demo record. Run your own test for a diagnosis of this device.
              </p>
            )}
          </Panel>

          <div className="hidden xl:block">
            <AiPanel
              metrics={metrics}
              findings={dx.findings}
              connectionType={connectionLabel(selected.connection_type)}
              historyNote={dx.historyNote}
              test={selected}
              severity={dx.severity}
              confidence={dx.confidence}
            />
          </div>
        </div>
      </div>
    </div>
  );
}