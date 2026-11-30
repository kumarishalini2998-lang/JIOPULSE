import Sparkline from "@/components/kit/Sparkline";
import StatDelta from "@/components/kit/StatDelta";
import SourceTag from "@/components/kit/SourceTag";
import { fmtSpeed, fmtMs } from "@/lib/format";
import { cn } from "@/lib/utils";

function Card({ label, value, unit, delta, deltaInvert, series, color, tag, status, statusTone }) {
  return (
    <div className="panel flex flex-col justify-between p-3.5">
      <div className="flex items-start justify-between gap-2">
        <p className="mono-label leading-tight">{label}</p>
        {tag && <SourceTag kind={tag} />}
      </div>

      <div className="mt-2 flex items-end justify-between gap-2">
        <p className="telemetry font-display text-[26px] font-extrabold leading-none text-foreground">
          {value}
          {unit && <span className="ml-1 text-[11px] font-semibold text-muted-foreground">{unit}</span>}
        </p>
      </div>

      <div className="mt-1.5 flex items-center justify-between gap-2">
        <StatDelta value={delta} invert={deltaInvert} />
        {status && (
          <span className={cn("inline-flex items-center gap-1 text-[10px] font-semibold", statusTone || "text-muted-foreground")}>
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {status}
          </span>
        )}
      </div>

      <div className="mt-2 -mx-1">
        <Sparkline values={series} color={color} height={30} />
      </div>
    </div>
  );
}

export default function KpiGrid({ metrics, series, deltas, issueCount, score, stability, sourceTag, issueSourceTag }) {
  const downloadSeries = series.map((s) => s.download).filter((v) => v != null);
  const uploadSeries = series.map((s) => s.upload).filter((v) => v != null);
  const pingSeries = series.map((s) => s.ping).filter((v) => v != null);
  const scoreSeries = series.map((s) => s.score).filter((v) => v != null);

  return (
    <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-6">
      <Card
        label="Score (avg metrics)"
        value={score?.score != null ? Math.round(score.score) : "—"}
        unit={score?.score != null ? "/100" : ""}
        delta={deltas?.score}
        series={scoreSeries}
        color="#20D4F2"
        tag={sourceTag}
        status={score?.quality}
        statusTone="text-accent"
      />
      <Card
        label="Download"
        value={metrics.download != null ? fmtSpeed(metrics.download) : "—"}
        unit="Mbps"
        delta={deltas?.download}
        series={downloadSeries}
        color="#1677FF"
        tag={sourceTag}
      />
      <Card
        label="Upload"
        value={metrics.upload != null ? fmtSpeed(metrics.upload) : "—"}
        unit="Mbps"
        delta={deltas?.upload}
        series={uploadSeries}
        color="#9B8AFB"
        tag={sourceTag}
      />
      <Card
        label="Latency"
        value={metrics.ping != null ? fmtMs(metrics.ping) : "—"}
        unit="ms"
        delta={deltas?.ping}
        deltaInvert
        series={pingSeries}
        color="#F5B942"
        tag={sourceTag}
      />
      <Card
        label="Stability"
        value={stability != null ? stability : "—"}
        unit={stability != null ? "%" : ""}
        delta={deltas?.stability}
        series={scoreSeries}
        color="#24D18A"
        tag={sourceTag}
        status={stability == null ? null : stability >= 80 ? "Stable" : stability >= 55 ? "Variable" : "Unstable"}
        statusTone={stability == null ? undefined : stability >= 80 ? "text-success" : stability >= 55 ? "text-warning" : "text-critical"}
      />
      <Card
        label="Visible unresolved reports"
        value={issueCount ?? "—"}
        unit="reports"
        delta={deltas?.issues}
        deltaInvert
        series={series.map((s) => s.count).filter((v) => v != null)}
        color="#F15B68"
        tag={issueSourceTag}
        status="Community"
        statusTone="text-muted-foreground"
      />
    </div>
  );
}