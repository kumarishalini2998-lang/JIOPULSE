import { Gauge, Brain, GitCompareArrows, Stethoscope, CheckCheck } from "lucide-react";

const STEPS = [
  { icon: Gauge, title: "Measure", body: "Real download, upload, latency and jitter readings taken in your browser." },
  { icon: Brain, title: "Understand", body: "A transparent score and evidence-based explanation of what is weak." },
  { icon: GitCompareArrows, title: "Compare", body: "Your results against your own history, time of day and nearby reports." },
  { icon: Stethoscope, title: "Diagnose", body: "Rule-based findings, then AI narrative on top of the same evidence." },
  { icon: CheckCheck, title: "Resolve", body: "Step-by-step fixes, a shareable report and a complaint reference log." },
];

export default function JourneyStrip() {
  return (
    <section className="border-y border-white/5 bg-secondary/40">
      <div className="mx-auto max-w-7xl px-5 py-14 lg:px-8">
        <p className="mono-label">The customer journey</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {STEPS.map((s, i) => (
            <div key={s.title} className="group relative rounded-xl border border-white/8 bg-card/60 p-4 transition-colors hover:border-accent/30">
              <div className="flex items-center gap-2">
                <s.icon className="h-4 w-4 text-accent" />
                <span className="font-mono text-[10px] text-muted-foreground">0{i + 1}</span>
              </div>
              <h3 className="mt-3 font-display text-[15px] font-bold text-foreground">{s.title}</h3>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">{s.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}