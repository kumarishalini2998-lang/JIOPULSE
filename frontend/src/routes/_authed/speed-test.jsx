import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Activity, CircleStop, Gauge, Play, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import PageHeader from "@/components/kit/PageHeader";
import SpeedGauge from "@/components/kit/SpeedGauge";
import SourceTag from "@/components/kit/SourceTag";
import ConnectionPicker from "@/components/speedtest/ConnectionPicker";
import LiveGraph from "@/components/speedtest/LiveGraph";
import ResultSummary from "@/components/speedtest/ResultSummary";
import { runNetworkTest } from "@/lib/networkTest";
import { computeScore, qualityLabel } from "@/lib/score";
import { connectionLabel } from "@/lib/constants";
import { downloadCsv, fmtDateTime, fmtMs, fmtSpeed } from "@/lib/format";
import { networkTestsAPI } from "@/api/restClient";
import { useNetworkData } from "@/lib/useNetworkData";
import { usePrefs } from "@/lib/prefs";
import { cn } from "@/lib/utils";

const PHASES = {
  idle: { label: "Ready to test", hint: "Measures latency, download and upload from this browser" },
  latency: { label: "Measuring latency", hint: "Sending timed probes to the configured API server" },
  download: { label: "Testing download speed", hint: "Streaming data from the configured API server" },
  upload: { label: "Testing upload speed", hint: "Sending data to the configured API server" },
  scoring: { label: "Calculating quality", hint: "Scoring the measured metrics" },
  done: { label: "Test complete", hint: "Results are ready below" },
  cancelled: { label: "Test cancelled", hint: "Nothing was saved" },
  error: { label: "Test could not complete", hint: "Check the connection and try again" },
};

export const Route = createFileRoute("/_authed/speed-test")({
  head: () => ({ meta: [{ title: "Speed Test — JIOPULSE" }] }),
  component: SpeedTestPage,
});

function SpeedTestPage() {
  const { realTests, refresh, error: historyError } = useNetworkData({ testLimit: 60 });
  const { prefs } = usePrefs();
  const [phase, setPhase] = useState("idle");
  const [progress, setProgress] = useState({ pct: 0, instant: null });
  const [series, setSeries] = useState([]);
  const [result, setResult] = useState(null);
  const [score, setScore] = useState(null);
  const [connectionType, setConnectionType] = useState("fiber_broadband");
  const [provider, setProvider] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState(null);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);

  const running = ["latency", "download", "upload", "scoring"].includes(phase);
  const previous = realTests.find((test) => test.connection_type === connectionType) || null;

  useEffect(() => () => abortRef.current?.abort(), []);

  const liveValue = progress.instant ?? 0;
  const gaugeValue = phase === "done" ? result?.download ?? 0 : running ? liveValue : result?.download ?? 0;
  const gaugeLabel = phase === "upload" ? "Upload" : "Download";

  const start = useCallback(async () => {
    const controller = new AbortController();
    abortRef.current?.abort();
    abortRef.current = controller;
    setError(null);
    setResult(null);
    setScore(null);
    setSeries([]);
    setSavedId(null);
    setProgress({ pct: 0, instant: null });
    setPhase("latency");

    try {
      const raw = await runNetworkTest({
        signal: controller.signal,
        onPhase: (p) => { if (abortRef.current === controller && !controller.signal.aborted) { setPhase(p); setProgress({ pct: 0, instant: null }); } },
        onProgress: (p) => {
          if (abortRef.current !== controller || controller.signal.aborted) return;
          setProgress({ pct: p.pct || 0, instant: typeof p.instant === "number" ? p.instant : null });
          if (typeof p.instant === "number") {
            setSeries((s) => [...s.slice(-70), { mbps: p.instant, phase: p.phase }]);
          }
        },
      });

      if (controller.signal.aborted) {
        if (abortRef.current === controller) setPhase("cancelled");
        return;
      }

      if (abortRef.current !== controller) return;
      setPhase("scoring");
      const computed = computeScore({
        download: raw.download,
        upload: raw.upload,
        ping: raw.ping,
        jitter: raw.jitter,
      });
      setResult(raw);
      setScore(computed);
      const failed = Object.entries(raw.phaseErrors).map(([name, detail]) => `${name}: ${detail}`);
      if (failed.length) setError(`Measurement issues — ${failed.join("; ")}.`);
      if (failed.length || [raw.download, raw.upload, raw.ping, raw.jitter].some((value) => value == null)) {
        if (!failed.length) setError("A required measurement could not be completed.");
        setPhase("error");
      } else setPhase("done");
    } catch (err) {
      if (controller.signal.aborted) { if (abortRef.current === controller) setPhase("cancelled"); }
      else if (abortRef.current === controller) { setError(err?.message || "The test could not complete."); setPhase("error"); }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  }, []);

  const cancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setPhase("cancelled");
  };

  const save = async () => {
    if (saving || savedId || phase !== "done" || !result || !score || result.failedPhases.length ||
      [result.download, result.upload, result.ping, result.jitter].some((v) => v == null)) return;
    setSaving(true);
    try {
      const saved = await networkTestsAPI.create({
        download_mbps: result.download,
        upload_mbps: result.upload,
        ping_ms: result.ping,
        jitter_ms: result.jitter,
        packet_loss_pct: null,
        isp_name: provider.trim() || undefined,
        connection_type: connectionType,

      });
      if (!saved?.id) throw new Error("Server did not confirm a saved test");
      setSavedId(saved.id);
      toast.success("Measurement saved to your history");
      refresh();
    } catch (err) {
      toast.error("Could not save this measurement");
      setError(err?.message || null);
    } finally {
      setSaving(false);
    }
  };

  const share = async () => {
    if (!result) return;
    const text = `JIOPULSE measurement — ${connectionLabel(connectionType)}\nDownload ${fmtSpeed(result.download)} Mbps · Upload ${fmtSpeed(
      result.upload,
    )} Mbps · Ping ${fmtMs(result.ping)} ms · Jitter ${fmtMs(result.jitter)} ms\nNetwork Experience Score ${score?.score ?? "—"}/100 (${qualityLabel(
      score?.score,
    )})\nMeasured in-browser on ${fmtDateTime(new Date().toISOString())}.`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "JIOPULSE measurement", text });
      } else {
        await navigator.clipboard.writeText(text);
        toast.success("Result copied to clipboard");
      }
    } catch {
      /* user dismissed the share sheet */
    }
  };

  const exportCsv = () => {
    if (!result) return;
    downloadCsv(
      `jiopulse-test-${Date.now()}.csv`,
      [{ ...result, score: score?.score, connection: connectionLabel(connectionType) }],
      [
        { label: "Date", value: () => fmtDateTime(new Date().toISOString()) },
        { label: "Network", value: (r) => r.connection },
        { label: "Download Mbps", value: (r) => r.download ?? "" },
        { label: "Upload Mbps", value: (r) => r.upload ?? "" },
        { label: "Ping ms", value: (r) => r.ping ?? "" },
        { label: "Jitter ms", value: (r) => r.jitter ?? "" },
        { label: "Request failure %", value: (r) => r.requestFailurePct ?? "" },
        { label: "Score", value: (r) => r.score ?? "" },
      ],
    );
  };

  const status = PHASES[phase] || PHASES.idle;
  const max = (result?.download ?? 0) > 500 ? 1000 : (result?.download ?? 0) > 200 ? 500 : (result?.download ?? 0) > 90 ? 200 : (result?.download ?? 0) > 40 ? 100 : 50;

  const tiles = useMemo(
    () => [
      { label: "Download", value: result?.download != null ? fmtSpeed(result.download) : "—", unit: "Mbps" },
      { label: "Upload", value: result?.upload != null ? fmtSpeed(result.upload) : "—", unit: "Mbps" },
      { label: "Ping", value: result?.ping != null ? fmtMs(result.ping) : "—", unit: "ms" },
      { label: "Jitter", value: result?.jitter != null ? fmtMs(result.jitter) : "—", unit: "ms" },
    ],
    [result],
  );

  return (
    <div>
      <PageHeader
        eyebrow="Measure"
        title="Network speed test"
        subtitle="Real measurements from this browser to the configured API server. Results depend on where that server runs."
        actions={<SourceTag kind="measured" label="Live measurement" />}
      />

      <div className="grid gap-2.5 xl:grid-cols-[1.6fr_1fr]">
        <section className="relative overflow-hidden rounded-2xl border border-accent/15 bg-gradient-to-b from-primary/[0.1] via-card to-card">
          <div className="pointer-events-none absolute inset-0 grid-backdrop opacity-60" />
          <div className="pointer-events-none absolute left-1/2 top-1/3 h-[340px] w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/20 blur-[100px]" />

          <div className="relative flex flex-col items-center px-4 pb-5 pt-7 sm:px-6">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  running ? "bg-accent animate-pulse" : phase === "done" ? "bg-success" : "bg-muted-foreground",
                )}
              />
              <p className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-accent">{status.label}</p>
            </div>

            <div className="mt-4">
              <SpeedGauge
                value={gaugeValue}
                max={max}
                size={292}
                label={gaugeLabel}
                active={running}
                caption={phase === "done" && result?.ping != null ? `Ping ${fmtMs(result.ping)} ms` : undefined}
              />
            </div>

            <p className="mt-1 text-center text-[11.5px] text-muted-foreground">{status.hint}</p>

            {running && (
              <div className="mt-4 w-full max-w-sm">
                <div className="h-1 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-[width] duration-200"
                    style={{ width: `${Math.max(4, Math.min(100, progress.pct))}%` }}
                  />
                </div>
              </div>
            )}

            <div className="mt-4 grid w-full max-w-md grid-cols-2 gap-2 sm:grid-cols-4">
              {tiles.map((t) => (
                <div key={t.label} className="rounded-lg border border-border/60 bg-background/40 px-2.5 py-2 text-center">
                  <p className="mono-label">{t.label}</p>
                  <p className="telemetry mt-0.5 font-display text-[16px] font-bold text-foreground">
                    {t.value}
                    <span className="ml-0.5 text-[9px] font-medium text-muted-foreground">{t.unit}</span>
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-center gap-2">
              {!running ? (
                <Button onClick={start} size="lg" className="h-11 gap-2 rounded-xl bg-primary px-6 text-[13.5px] font-semibold shadow-glow hover:bg-primary/90">
                  <Play className="h-4 w-4" />
                  {phase === "done" ? "Run test again" : "Start test"}
                </Button>
              ) : (
                <Button onClick={cancel} size="lg" variant="outline" className="h-11 gap-2 rounded-xl border-critical/40 bg-critical/10 px-6 text-[13.5px] font-semibold text-critical hover:bg-critical/15">
                  <CircleStop className="h-4 w-4" />
                  Cancel test
                </Button>
              )}
            </div>
          </div>

          <div className="relative border-t border-border/50 px-4 py-3.5">
            <div className="mb-2 flex items-center justify-between">
              <p className="mono-label">Live throughput</p>
              <span className="font-mono text-[9.5px] text-muted-foreground">{series.length} samples</span>
            </div>
            <LiveGraph series={series} height={120} />
          </div>
        </section>

        <div className="space-y-2.5">
          <section className="panel p-4">
            <ConnectionPicker
              value={connectionType}
              onChange={setConnectionType}
              provider={provider}
              onProviderChange={setProvider}
              disabled={running}
            />
          </section>

          <section className="panel p-4">
            <h2 className="flex items-center gap-2 font-display text-[13px] font-bold text-foreground">
              <Gauge className="h-3.5 w-3.5 text-accent" /> How this is measured
            </h2>
            <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-muted-foreground">
              <li>· Latency: 10 timed probes; median used, jitter from consecutive differences.</li>
              <li>· Download: streamed random-byte transfers for about 6 seconds or 12 MB; only complete transfers contribute to throughput, measured across elapsed wall time.</li>
              <li>· Upload: repeated 2 MB posts for up to 4 seconds or 8 MB; server-confirmed bytes are divided by elapsed wall time.</li>
              <li>· Packet loss is not measurable from a browser and is never estimated.</li>
              <li>· Results reflect this device → configured API server. If that server is on your LAN, you are measuring your LAN, not internet speed.</li>
            </ul>
          </section>

          {phase === "cancelled" && (
            <div className="rounded-xl border border-border/70 bg-secondary/40 px-3.5 py-3 text-[11.5px] text-muted-foreground">
              The test was cancelled before it finished, so no result was saved.
            </div>
          )}

          {historyError && (
            <div role="alert" className="rounded-xl border border-warning/30 bg-warning/[0.07] px-3.5 py-3 text-[11.5px] text-muted-foreground">
              History may be unavailable: {historyError.message}. This does not affect the live measurement.
            </div>
          )}

          {error && (
            <div className="flex gap-2 rounded-xl border border-critical/30 bg-critical/[0.07] px-3.5 py-3">
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-critical" />
              <p className="text-[11.5px] leading-relaxed text-muted-foreground">{error}</p>
            </div>
          )}

          {prefs.includeDemo && !result && (
            <div className="rounded-xl border border-warning/25 bg-warning/[0.05] px-3.5 py-3">
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                This page never shows demo values. Run a test to produce real measurements for this device.
              </p>
            </div>
          )}
        </div>
      </div>

      {phase === "done" && result && score && (
        <div className="mt-2.5">
          <ResultSummary
            result={result}
            score={score}
            previous={previous}
            connectionType={connectionType}
            onRetest={start}
            onSave={save}
            onShare={share}
            onExport={exportCsv}
            saving={saving}
            saved={!!savedId}
            savedId={savedId}
          />
        </div>
      )}

      <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-border/60 bg-secondary/30 px-3.5 py-3">
        <Activity className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          JIOPULSE is an independent prototype and is not affiliated with Jio. Measurements describe the path between your
          browser and the configured API server. A localhost or LAN server measures local throughput, not internet/ISP speed;
          these results are not an operator line-rate certification.
        </p>
      </div>
    </div>
  );
}
