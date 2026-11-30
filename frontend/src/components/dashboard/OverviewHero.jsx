import { Link } from "@tanstack/react-router";
import { Gauge, ArrowUpRight, Radar, Signal } from "lucide-react";
import { Button } from "@/components/ui/button";
import SpeedGauge from "@/components/kit/SpeedGauge";
import ScoreDial from "@/components/kit/ScoreDial";
import SourceTag from "@/components/kit/SourceTag";
import { qualityLabel } from "@/lib/score";
import { connectionShort } from "@/lib/constants";
import { fmtSpeed, fmtMs, relativeTime } from "@/lib/format";

const toneText = {
  excellent: "text-success",
  good: "text-accent",
  fair: "text-warning",
  poor: "text-critical",
  verypoor: "text-critical",
  none: "text-muted-foreground",
};

export default function OverviewHero({ latest, score, greeting, connectionType, usingDemo }) {
  const download = latest?.download_mbps ?? 0;
  const max = download > 500 ? 1000 : download > 200 ? 500 : download > 90 ? 200 : download > 40 ? 100 : 50;

  const tiles = [
    { label: "Download", value: latest ? fmtSpeed(latest.download_mbps) : "—", unit: "Mbps" },
    { label: "Upload", value: latest ? fmtSpeed(latest.upload_mbps) : "—", unit: "Mbps" },
    { label: "Ping", value: latest ? fmtMs(latest.ping_ms) : "—", unit: "ms" },
    { label: "Jitter", value: latest ? fmtMs(latest.jitter_ms) : "—", unit: "ms" },
  ];

  return (
    <section className="relative overflow-hidden rounded-2xl border border-accent/15 bg-gradient-to-br from-primary/[0.14] via-card to-accent/[0.06]">
      <div className="pointer-events-none absolute inset-0 grid-backdrop opacity-70" />
      <div className="pointer-events-none absolute -left-24 top-1/2 h-[420px] w-[420px] -translate-y-1/2 rounded-full bg-primary/20 blur-[110px]" />

      <div className="relative grid gap-6 p-5 sm:p-7 lg:grid-cols-[1.55fr_1fr] lg:items-center lg:gap-10">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent/[0.07] px-2.5 py-1">
              <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse-slow" />
              <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-accent">
                {latest ? "Latest measurement" : "No measurement yet"}
              </span>
            </span>
            {latest && <SourceTag kind={latest.source === "demo" ? "demo" : "live"} />}
            {latest && <span className="text-[10.5px] text-muted-foreground">{relativeTime(latest.created_date)}</span>}
          </div>

          <h1 className="mt-3 font-display text-[clamp(1.5rem,3.2vw,2.1rem)] font-extrabold leading-[1.12] tracking-tight text-foreground">
            {greeting}, welcome to JIOPULSE.
          </h1>
          <p className="mt-1.5 text-[13px] text-muted-foreground">Your complete network experience, intelligently monitored.</p>

          <div className="mt-5 flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-7">
            <SpeedGauge value={download} max={max} size={188} label="Download" active={!usingDemo} />
            <div className="grid w-full flex-1 grid-cols-2 gap-2">
              {tiles.map((t) => (
                <div key={t.label} className="rounded-lg border border-border/60 bg-background/40 px-3 py-2.5 backdrop-blur-sm">
                  <p className="mono-label">{t.label}</p>
                  <p className="telemetry mt-0.5 font-display text-[19px] font-bold text-foreground">
                    {t.value}
                    <span className="ml-1 text-[10px] font-medium text-muted-foreground">{t.unit}</span>
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Button asChild className="h-10 gap-1.5 rounded-xl bg-primary px-4 text-[13px] font-semibold shadow-glow hover:bg-primary/90">
              <Link to="/speed-test">
                <Gauge className="h-4 w-4" />
                Run network test
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="h-10 gap-1.5 rounded-xl border-border/80 bg-white/[0.02] px-4 text-[13px] font-semibold hover:bg-white/5"
            >
              <Link to="/map">
                <Radar className="h-4 w-4" />
                Explore network map
              </Link>
            </Button>
            {latest && (
              <span className="ml-1 inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Signal className="h-3.5 w-3.5 text-accent" />
                {connectionShort(connectionType || latest.connection_type)}
              </span>
            )}
          </div>
        </div>

        <div className="relative rounded-xl border border-border/60 bg-background/45 p-4 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <p className="mono-label">Network experience score</p>
            <SourceTag kind={latest?.source === "demo" ? "demo" : "live"} />
          </div>

          <div className="mt-2 flex justify-center">
            <ScoreDial value={score?.score ?? null} size={168} caption={score?.score != null ? qualityLabel(score.score) : "No data"} label="Score" />
          </div>

          <div className={`mt-1 rounded-lg border border-border/60 bg-card/60 px-3 py-2.5 text-center ${toneText[score?.tone || "none"]}`}>
            <p className="text-[11.5px] font-semibold">
              {score?.score != null ? `${qualityLabel(score.score)} connection` : "Awaiting first measurement"}
            </p>
            <p className="mt-0.5 text-[10.5px] leading-snug text-muted-foreground">
              {score?.weakest ? `Weakest: ${score.weakest.label.toLowerCase()}` : "Score needs at least one measured metric"}
            </p>
          </div>

          <Link
            to="/diagnosis"
            className="mt-2.5 flex items-center justify-between rounded-lg border border-accent/20 bg-accent/[0.06] px-3 py-2 text-[11.5px] font-semibold text-accent hover:bg-accent/10"
          >
            Open AI diagnosis
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}