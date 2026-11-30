import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Download, FileText, Loader2, Printer } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/kit/PageHeader";
import Panel from "@/components/kit/Panel";
import SourceTag from "@/components/kit/SourceTag";
import EmptyState from "@/components/kit/EmptyState";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useNetworkData } from "@/lib/useNetworkData";
import { diagnose } from "@/lib/diagnosis";
import { computeScore, qualityLabel } from "@/lib/score";
import { connectionLabel } from "@/lib/constants";
import { areaStats } from "@/lib/analytics";
import { fmtDateTime, fmtMs, fmtSpeed } from "@/lib/format";
import { downloadDiagnosticPdf } from "@/lib/pdfReport";
import { reportSnapshotPdfArgs } from "@/lib/reportSnapshot";
import { reportsAPI } from "@/api/restClient";

export const Route = createFileRoute("/_authed/reports")({
  head: () => ({ meta: [{ title: "Diagnostic Reports — JIOPULSE" }] }),
  component: ReportsPage,
});

function ReportsPage() {
  const { tests, reports, latest, loading, error: dataError } = useNetworkData({ testLimit: 500 });
  const [stored, setStored] = useState([]);
  const [storedError, setStoredError] = useState(null);
  const [revision, setRevision] = useState(0);
  const [storedLoading, setStoredLoading] = useState(true);
  useEffect(() => {
    let active = true;
    reportsAPI.list(100).then((rows) => { if (active) { setStored(rows); setStoredError(null); setStoredLoading(false); } })
      .catch((err) => { if (active) { setStoredError(err); setStoredLoading(false); } });
    return () => { active = false; };
  }, [revision]);
  const [testId, setTestId] = useState(null);
  const [includeDiagnosis, setIncludeDiagnosis] = useState(true);
  const [includeCommunity, setIncludeCommunity] = useState(true);
  const [busy, setBusy] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);
  const [downloadError, setDownloadError] = useState(null);

  const test = useMemo(() => tests.find((t) => t.id === testId) || latest, [tests, testId, latest]);
  const comparable = useMemo(() => tests.filter((t) => t.source === test?.source && t.connection_type === test?.connection_type), [tests, test]);

  const score = useMemo(
    () =>
      test?.source !== "demo" && test?.score != null ? { score: test.score } : computeScore({
        download: test?.download_mbps,
        upload: test?.upload_mbps,
        ping: test?.ping_ms,
        jitter: test?.jitter_ms,
      }),
    [test],
  );

  const dx = useMemo(
    () =>
      diagnose(
        {
          download: test?.download_mbps,
          upload: test?.upload_mbps,
          ping: test?.ping_ms,
          jitter: test?.jitter_ms,
          requestFailurePct: test?.request_failure_pct,
          latencySamples: test?.latency_samples,
        },
        comparable.filter((t) => t.id !== test?.id).slice(0, 10),
        { connectionLabel: connectionLabel(test?.connection_type) },
      ),
    [test, comparable],
  );

  const community = useMemo(() => areaStats(reports.filter((report) => report.source !== "demo")).slice(0, 4), [reports]);

  const downloadSaved = async (id) => {
    setDownloadingId(id);
    setDownloadError(null);
    try {
      // Fetch the immutable server snapshot, not the current test or the list row.
      const snapshot = await reportsAPI.get(id);
      if (snapshot.id !== id) throw new Error("Server returned a different report");
      downloadDiagnosticPdf(reportSnapshotPdfArgs(snapshot));
      toast.success(`PDF export started for saved report ${id}`);
    } catch (err) {
      const message = `Could not download saved report ${id}: ${err.message || "PDF export failed"}`;
      setDownloadError(message);
      toast.error(message);
    } finally {
      setDownloadingId(null);
    }
  };

  const generate = async () => {
    if (!test) return;
    setBusy(true);
    let savedId = null;
    try {
      // Server generate creates the diagnosis if absent; do not post a second one.
      // Without diagnosis, keep the PDF local rather than save contrary content.
      let snapshot = null;
      if (test.source !== "demo" && includeDiagnosis) {
        snapshot = await reportsAPI.generate(test.id, `Network Diagnostic Report - ${fmtDateTime(test.created_date)}`);
        savedId = snapshot?.id || null;
        setRevision((n) => n + 1);
      }
      downloadDiagnosticPdf(snapshot
        ? reportSnapshotPdfArgs(snapshot)
        : {
          test,
          diagnosis: includeDiagnosis ? dx : null,
          score,
          options: { community: includeCommunity ? community : [] },
        });
      toast.success(snapshot ? `Saved report ${savedId}; PDF export started` : "PDF export started (not persisted)");
    } catch (err) {
      toast.error(savedId
        ? `Report ${savedId} was saved, but PDF export failed: ${err.message || "unknown error"}. Download it from Saved reports.`
        : err.message || "The report could not be generated");
    } finally {
      setBusy(false);
    }
  };

  if (!loading && !test && !stored.length && !storedError && !dataError) {
    return (
      <div>
        <PageHeader eyebrow="Resolve" title="Diagnostic reports" subtitle="A shareable record of what you measured and what it means." />
        <Panel>
          <EmptyState
            icon={FileText}
            title="Nothing to report on yet"
            description="Reports are generated from a stored measurement. Run and save a network test first."
          />
        </Panel>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Resolve"
        title="Diagnostic reports"
        subtitle="Real-test PDFs with diagnosis use matching saved server snapshots; PDFs without diagnosis and demo PDFs stay local. Community context is local-only."
        actions={
          <>
            {test && <SourceTag kind={test.source === "demo" ? "demo" : "live"} />}
            <Button onClick={generate} disabled={busy || !test} size="sm" className="h-9 gap-1.5 bg-primary px-3 text-[12px] font-semibold hover:bg-primary/90">
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              Download PDF
            </Button>
          </>
        }
      />

      {loading && <p className="mb-2 text-xs text-muted-foreground">Loading report sources…</p>}
      {dataError && <p role="alert" className="mb-2 text-xs text-warning">Could not load measurements: {dataError.message}</p>}
      <Panel title="Saved reports" subtitle="The newest 100 server-persisted snapshots for this account. Re-downloads use the original stored metrics and diagnosis, without community context or a new save." icon={FileText}>
        {downloadError && <p role="alert" className="mb-2 text-xs text-critical">{downloadError}</p>}
        {storedLoading && <p className="text-xs text-muted-foreground">Loading saved reports…</p>}
        {storedError && <p role="alert" className="text-xs text-critical">Could not load saved reports: {storedError.message}</p>}
        {!storedLoading && !storedError && !stored.length && <p className="text-xs text-muted-foreground">No saved reports yet.</p>}
        <ul className="space-y-1">{stored.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 py-2 text-xs">
            <span className="min-w-0 break-words">{r.title} · {r.source === "demo" ? "Demo snapshot" : "Real test snapshot"} · ID {r.id} · <time dateTime={r.generated_at}>{fmtDateTime(r.generated_at)}</time></span>
            {r.source === "real" && (
              <Button type="button" size="sm" variant="outline" disabled={downloadingId !== null || busy} onClick={() => downloadSaved(r.id)} aria-label={`Download PDF for saved report ${r.id}`}>
                {downloadingId === r.id ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Download className="mr-1 h-3.5 w-3.5" />}
                Download PDF
              </Button>
            )}
          </li>
        ))}</ul>
      </Panel>
      <div className="mt-2.5 grid gap-2.5 xl:grid-cols-[1fr_1.3fr]">
        <div className="space-y-2.5">
          <Panel title="Report source" subtitle="Choose the measurement to include" icon={FileText}>
            <div className="scroll-slim max-h-[260px] space-y-1.5 overflow-y-auto pr-1">
              {tests.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTestId(t.id)}
                  className={`flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                    test?.id === t.id ? "border-accent/50 bg-accent/10" : "border-border/50 bg-secondary/25 hover:border-accent/25"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11.5px] font-semibold text-foreground">
                      {t.download_mbps != null ? `${fmtSpeed(t.download_mbps)} Mbps` : "Partial test"} ·{" "}
                      {t.ping_ms != null ? `${fmtMs(t.ping_ms)} ms` : "—"}
                    </p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      {fmtDateTime(t.created_date)} · {connectionLabel(t.connection_type)}
                    </p>
                  </div>
                  <SourceTag kind={t.source === "demo" ? "demo" : "live"} />
                </button>
              ))}
            </div>
          </Panel>

          <Panel title="Include" subtitle="Sections in the PDF">
            <div className="space-y-3">
              <label className="flex items-center justify-between gap-3">
                <span className="text-[12px] text-foreground">Diagnosis, evidence and actions</span>
                <Switch checked={includeDiagnosis} onCheckedChange={setIncludeDiagnosis} />
              </label>
              <label className="flex items-center justify-between gap-3">
                <span className="text-[12px] text-foreground">Community context (top areas in the public feed)</span>
                <Switch checked={includeCommunity} disabled={test?.source !== "demo" && includeDiagnosis} onCheckedChange={setIncludeCommunity} />
              </label>
            </div>
            <p className="mt-3 border-t border-border/50 pt-2.5 text-[10px] leading-relaxed text-muted-foreground">
              Turning diagnosis off downloads a local-only PDF; the server always includes diagnosis in saved reports. The PDF is not an operator line-rate certification.
              {test?.source !== "demo" && includeDiagnosis && " Community context cannot be included in a saved snapshot PDF; turn off diagnosis for a local-only PDF."}
              {includeCommunity && " Community context excludes all simulated reports."}
            </p>
          </Panel>
        </div>

        <Panel
          title="Preview"
          subtitle="How the generated document reads"
          icon={Printer}
          action={
            <span className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">A4 · PDF</span>
          }
        >
          <div className="rounded-xl border border-border/60 bg-white/[0.97] p-5 text-[#162030]">
            <div className="flex items-start justify-between border-b-2 border-[#14b4d2] pb-3">
              <div>
                <p className="font-display text-[18px] font-extrabold tracking-tight text-[#080f1e]">JIOPULSE</p>
                <p className="text-[10px] text-[#6e7a8c]">Network Experience Report {test?.source === "demo" ? "· SIMULATED DEMO DATA" : ""}</p>
              </div>
              <div className="text-right">
                <p className="text-[9px] text-[#6e7a8c]">{fmtDateTime(new Date().toISOString())}</p>
                <p className="text-[9px] text-[#6e7a8c]">Independent prototype</p>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between rounded-lg bg-[#f4f7fb] px-3 py-2.5">
              <div>
                <p className="font-display text-[24px] font-extrabold leading-none text-[#080f1e]">{score.score ?? "—"}</p>
                <p className="mt-1 text-[9px] text-[#6e7a8c]">Score · {qualityLabel(score.score)}</p>
              </div>
              <div className="text-right text-[9px] text-[#6e7a8c]">
                <p>{connectionLabel(test?.connection_type)}</p>
                <p>{test ? fmtDateTime(test.created_date) : "—"}</p>
                <p>{test?.area_label || "Area not recorded"}</p>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-[10px]">
              {[
                ["Download", test?.download_mbps != null ? `${fmtSpeed(test.download_mbps)} Mbps` : "not measured"],
                ["Upload", test?.upload_mbps != null ? `${fmtSpeed(test.upload_mbps)} Mbps` : "not measured"],
                ["Latency", test?.ping_ms != null ? `${fmtMs(test.ping_ms)} ms` : "not measured"],
                ["Jitter", test?.jitter_ms != null ? `${fmtMs(test.jitter_ms)} ms` : "not measured"],
                ["Request failure rate", test?.request_failure_pct != null ? `${test.request_failure_pct}%` : "not recorded"],
                ["Packet loss", "not measurable in browser"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between border-b border-[#e6ebf2] py-0.5">
                  <span className="text-[#6e7a8c]">{k}</span>
                  <span className="font-semibold">{v}</span>
                </div>
              ))}
            </div>

            {includeDiagnosis && (
              <div className="mt-3">
                <p className="text-[9px] font-bold uppercase tracking-wider text-[#6e7a8c]">Diagnosis</p>
                <p className="mt-1 text-[11px] font-bold">{dx.headline}</p>
                <p className="mt-1 text-[10px] leading-relaxed text-[#3c4859]">{dx.summary}</p>
                {dx.findings.length > 0 && (
                  <ul className="mt-1.5 space-y-0.5">
                    {dx.findings.slice(0, 3).map((f) => (
                      <li key={f.id} className="text-[10px] text-[#3c4859]">
                        • <span className="font-semibold">{f.title}</span> — {f.evidence.join(" · ")}
                      </li>
                    ))}
                  </ul>
                )}
                {dx.recommendations.length > 0 && (
                  <>
                    <p className="mt-2 text-[9px] font-bold uppercase tracking-wider text-[#6e7a8c]">Recommended actions</p>
                    <ul className="mt-1 space-y-0.5">
                      {dx.recommendations.slice(0, 4).map((r) => (
                        <li key={r} className="text-[10px] text-[#3c4859]">
                          • {r}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}

            {includeCommunity && community.length > 0 && (
              <div className="mt-3">
                <p className="text-[9px] font-bold uppercase tracking-wider text-[#6e7a8c]">Community context (top approved non-demo areas)</p>
                <ul className="mt-1 space-y-0.5">
                  {community.map((c) => (
                    <li key={c.area} className="text-[10px] text-[#3c4859]">
                      • {c.area}: {c.count} report(s), most common {c.mostCommon.replace(/_/g, " ")}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p className="mt-3 border-t border-[#e6ebf2] pt-2 text-[8px] leading-relaxed text-[#8a95a5]">
              Measured in-browser against JIOPULSE edge endpoints. Indicator of the user's experience, not an operator
              line-rate certification. JIOPULSE is not affiliated with Jio.
            </p>
          </div>
        </Panel>
      </div>
    </div>
  );
}