import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Bookmark, Download, FileText, RefreshCw, Share2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import ScoreDial from "@/components/kit/ScoreDial";
import SourceTag from "@/components/kit/SourceTag";
import StatDelta from "@/components/kit/StatDelta";
import { qualityLabel } from "@/lib/score";
import { connectionLabel } from "@/lib/constants";
import { fmtMs, fmtSpeed } from "@/lib/format";

export default function ResultSummary({
  result,
  score,
  previous,
  connectionType,
  onRetest,
  onSave,
  onShare,
  onExport,
  saving,
  saved,
  savedId,
}) {
  const rows = [
    { key: "download", label: "Download", value: fmtSpeed(result.download), unit: "Mbps", prev: previous?.download_mbps },
    { key: "upload", label: "Upload", value: fmtSpeed(result.upload), unit: "Mbps", prev: previous?.upload_mbps },
    { key: "ping", label: "Latency", value: fmtMs(result.ping), unit: "ms", prev: previous?.ping_ms, invert: true },
    { key: "jitter", label: "Jitter", value: fmtMs(result.jitter), unit: "ms", prev: previous?.jitter_ms, invert: true },
  ];

  const pct = (now, before) => {
    if (typeof now !== "number" || typeof before !== "number" || !before) return null;
    return Math.round(((now - before) / before) * 1000) / 10;
  };

  return (
    <div className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 px-4 py-3">
        <div className="flex items-center gap-2">
          <h2 className="font-display text-[14px] font-bold text-foreground">Measurement result</h2>
          <SourceTag kind="live" label="Measured" />
          {result.failedPhases?.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded border border-warning/30 bg-warning/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-warning">
              <TriangleAlert className="h-2.5 w-2.5" /> Partial
            </span>
          )}
        </div>
        <p className="text-[11px] text-muted-foreground">{connectionLabel(connectionType)}</p>
      </div>

      <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[auto_1fr] lg:items-center lg:gap-7">
        <div className="flex justify-center">
          <ScoreDial value={score.score} size={168} caption={score.score != null ? qualityLabel(score.score) : "No data"} label="Score" />
        </div>

        <div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {rows.map((r) => (
              <div key={r.key} className="rounded-lg border border-border/60 bg-secondary/35 px-3 py-2.5">
                <p className="mono-label">{r.label}</p>
                <p className="telemetry mt-0.5 font-display text-[20px] font-bold text-foreground">
                  {r.value}
                  <span className="ml-1 text-[10px] font-medium text-muted-foreground">{r.unit}</span>
                </p>
                <StatDelta value={pct(r.value === "—" ? null : Number(r.value.replace(/,/g, "")), r.prev)} invert={r.invert} className="mt-1" />
              </div>
            ))}
          </div>

          <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
            <div className="rounded-lg border border-border/60 bg-secondary/35 px-3 py-2.5">
              <p className="mono-label">Request failure rate</p>
              <p className="mt-0.5 text-[12.5px] font-semibold text-foreground">
                {result.requestFailurePct != null ? `${result.requestFailurePct}%` : "Unavailable"}
              </p>
              <p className="mt-0.5 text-[10px] leading-snug text-muted-foreground">Failed probe requests during the latency phase.</p>
            </div>
            <div className="rounded-lg border border-border/60 bg-secondary/35 px-3 py-2.5">
              <p className="mono-label">Packet loss</p>
              <p className="mt-0.5 text-[12.5px] font-semibold text-muted-foreground">Not measurable in browser</p>
              <p className="mt-0.5 text-[10px] leading-snug text-muted-foreground">JIOPULSE does not estimate this value.</p>
            </div>
          </div>

          {previous && (
            <p className="mt-2.5 text-[11px] text-muted-foreground">
              Compared with your previous test: {previous.download_mbps?.toFixed(1)} Mbps down · {Math.round(previous.ping_ms || 0)} ms ping.
            </p>
          )}
        </div>
      </div>

      {result.failedPhases?.length > 0 && (
        <p className="px-4 pb-2 text-[11px] text-warning">Incomplete measurement: {result.failedPhases.join(", ")}. Retest before saving.</p>
      )}
      <div className="flex flex-wrap items-center gap-2 border-t border-border/50 px-4 py-3">
        <Button onClick={onSave} disabled={saving || saved || result.failedPhases?.length > 0 || [result.download, result.upload, result.ping, result.jitter].some((v) => v == null)} size="sm" className="h-9 gap-1.5 bg-primary px-3 text-[12px] font-semibold hover:bg-primary/90">
          <Bookmark className="h-3.5 w-3.5" />
          {saved ? "Saved to history" : saving ? "Saving…" : result.failedPhases?.length ? "Incomplete result" : "Save result"}
        </Button>
        <Button onClick={onRetest} size="sm" variant="outline" className="h-9 gap-1.5 border-border/80 bg-white/[0.02] px-3 text-[12px] font-semibold hover:bg-white/5">
          <RefreshCw className="h-3.5 w-3.5" /> Retest
        </Button>
        <Button onClick={onShare} size="sm" variant="outline" className="h-9 gap-1.5 border-border/80 bg-white/[0.02] px-3 text-[12px] font-semibold hover:bg-white/5">
          <Share2 className="h-3.5 w-3.5" /> Share
        </Button>
        <Button onClick={onExport} size="sm" variant="outline" className="h-9 gap-1.5 border-border/80 bg-white/[0.02] px-3 text-[12px] font-semibold hover:bg-white/5">
          <Download className="h-3.5 w-3.5" /> Export CSV
        </Button>
        <Button asChild size="sm" variant="ghost" className="h-9 gap-1.5 px-3 text-[12px] font-semibold text-accent hover:bg-accent/10">
          <Link to="/diagnosis">
            <FileText className="h-3.5 w-3.5" /> Diagnose this
          </Link>
        </Button>
        {savedId && (
          <Button asChild size="sm" variant="ghost" className="ml-auto h-9 gap-1 px-2 text-[11.5px] text-muted-foreground hover:text-foreground">
            <Link to="/reports">
              Generate report <ArrowUpRight className="h-3 w-3" />
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
}