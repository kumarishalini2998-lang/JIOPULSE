import { Activity, BarChart3, FileText, MapPin, ShieldCheck, Sparkles } from "lucide-react";

const FEATURES = [
  {
    icon: Activity,
    title: "Browser-grade measurement",
    body: "Latency sampling, sustained download and upload throughput against JIOPULSE edge endpoints — with jitter derived from real sample variance.",
    tag: "Measured",
  },
  {
    icon: Sparkles,
    title: "Evidence-based AI diagnosis",
    body: "Rule findings are computed first, then an AI layer explains them in plain language without inventing faults it cannot see.",
    tag: "Explained",
  },
  {
    icon: MapPin,
    title: "Community experience map",
    body: "Coarse, privacy-safe area clusters of reported issues — never your exact home location.",
    tag: "Crowd",
  },
  {
    icon: BarChart3,
    title: "Longitudinal analytics",
    body: "Trends by hour, day and week with stability analysis and an insights feed driven by your own stored results.",
    tag: "Tracked",
  },
  {
    icon: FileText,
    title: "Support-ready reports",
    body: "A branded PDF with metrics, score, diagnosis and recommendations you can attach to a support request.",
    tag: "Shareable",
  },
  {
    icon: ShieldCheck,
    title: "Honest by design",
    body: "Real measurements, your submitted reports and simulated demo data are always labelled and kept visually separate.",
    tag: "Transparent",
  },
];

export default function FeatureGrid() {
  return (
    <section className="mx-auto max-w-7xl px-5 py-16 lg:px-8 lg:py-24">
      <div className="max-w-2xl">
        <p className="mono-label">Capabilities</p>
        <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-[2.25rem]">
          A command centre for your connection
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
          Every module works on the same measurement record, so a test you run once powers your
          score, diagnosis, analytics, map contribution and report.
        </p>
      </div>

      <div className="mt-10 grid gap-3.5 md:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f) => (
          <div key={f.title} className="group rounded-2xl border border-white/8 bg-card/60 p-5 transition-all hover:-translate-y-0.5 hover:border-accent/30 hover:bg-card">
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-accent/20 bg-accent/10">
                <f.icon className="h-4 w-4 text-accent" />
              </span>
              <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">{f.tag}</span>
            </div>
            <h3 className="mt-4 font-display text-base font-bold text-foreground">{f.title}</h3>
            <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{f.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}