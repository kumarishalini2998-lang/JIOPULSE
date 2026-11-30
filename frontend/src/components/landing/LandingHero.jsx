import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowRight, Activity, Gauge, Radar } from "lucide-react";
import { Button } from "@/components/ui/button";
import ScoreDial from "@/components/kit/ScoreDial";

const SAMPLE = [
  { label: "Download", value: "182.4", unit: "Mbps" },
  { label: "Upload", value: "24.9", unit: "Mbps" },
  { label: "Ping", value: "18", unit: "ms" },
  { label: "Jitter", value: "3.2", unit: "ms" },
];

export default function LandingHero() {
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 grid-backdrop" />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-primary/20 blur-[140px]" />

      <div className="relative mx-auto grid max-w-7xl gap-14 px-5 pb-20 pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:px-8 lg:pb-28 lg:pt-24">
        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <div className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent/5 px-3 py-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse-slow" />
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-accent">
              Independent network intelligence
            </span>
          </div>

          <h1 className="mt-6 font-display text-[clamp(2.5rem,5vw,4.25rem)] font-extrabold leading-[0.98] tracking-tight text-foreground">
            Know exactly what
            <br />
            your network is
            <br />
            <span className="text-gradient">actually doing.</span>
          </h1>

          <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
            JIOPULSE measures real performance from your browser, explains what is affecting your
            experience, and shows how your area compares. Then it turns all of it into evidence you
            can hand to support.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button asChild size="lg" className="h-12 gap-2 rounded-xl bg-primary px-6 text-sm font-semibold shadow-glow hover:bg-primary/90">
              <Link to="/speed-test">
                <Gauge className="h-4 w-4" />
                Run network test
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="h-12 gap-2 rounded-xl border-white/12 bg-white/[0.02] px-6 text-sm font-semibold text-foreground hover:bg-white/5"
            >
              <Link to="/map">
                <Radar className="h-4 w-4" />
                Explore network map
              </Link>
            </Button>
          </div>

          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-2 text-[12px] text-muted-foreground">
            {["Measure", "Understand", "Compare", "Diagnose", "Resolve"].map((s, i) => (
              <span key={s} className="flex items-center gap-2">
                {i > 0 && <span className="h-1 w-1 rounded-full bg-border" />}
                <span className="font-medium">{s}</span>
              </span>
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.15 }}
          className="relative"
        >
          <div className="panel relative overflow-hidden p-6 lg:p-7">
            <div className="flex items-start justify-between">
              <div>
                <p className="mono-label">Live experience monitor</p>
                <p className="mt-1.5 font-display text-lg font-bold text-foreground">Connection snapshot</p>
              </div>
              <span className="rounded-md border border-warning/30 bg-warning/10 px-2 py-1 font-mono text-[9px] uppercase tracking-wider text-warning">
                Sample data
              </span>
            </div>

            <div className="mt-6 flex flex-col items-center">
              <ScoreDial value={86} size={196} caption="Good" label="Score" />
            </div>

            <div className="mt-6 grid grid-cols-2 gap-2.5">
              {SAMPLE.map((m) => (
                <div key={m.label} className="panel-flat px-3.5 py-3">
                  <p className="mono-label">{m.label}</p>
                  <p className="telemetry mt-1 font-display text-xl font-bold text-foreground">
                    {m.value}
                    <span className="ml-1 text-[11px] font-medium text-muted-foreground">{m.unit}</span>
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-3 flex items-center gap-2 rounded-xl border border-accent/20 bg-accent/5 px-3.5 py-3">
              <Activity className="h-4 w-4 shrink-0 text-accent" />
              <p className="text-[12px] leading-snug text-muted-foreground">
                Latency rises between <span className="text-foreground">19:00–22:00</span> — consistent
                with evening congestion.
              </p>
            </div>
          </div>

          <div className="absolute -bottom-5 -left-4 hidden items-center gap-2 rounded-xl border border-white/10 bg-card/95 px-3.5 py-2.5 shadow-panel backdrop-blur-xl sm:flex">
            <span className="h-2 w-2 rounded-full bg-success" />
            <span className="text-[11px] font-medium text-foreground">Measurements run in your browser</span>
            <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
          </div>
        </motion.div>
      </div>
    </section>
  );
}