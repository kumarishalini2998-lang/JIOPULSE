import { AlertTriangle, ArrowRight, Lightbulb, Ruler, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";

const SEVERITY = {
  none: { label: "No issue", cls: "border-success/30 bg-success/10 text-success" },
  low: { label: "Low", cls: "border-success/30 bg-success/10 text-success" },
  moderate: { label: "Moderate", cls: "border-warning/30 bg-warning/10 text-warning" },
  high: { label: "High", cls: "border-critical/30 bg-critical/10 text-critical" },
};

export default function FindingCard({ finding, index }) {
  const sev = SEVERITY[finding.severity] || SEVERITY.low;
  return (
    <article className="rounded-xl border border-border/60 bg-secondary/25 p-3.5">
      <header className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-accent/25 bg-accent/10 font-mono text-[10px] font-bold text-accent">
            {index + 1}
          </span>
          <h3 className="font-display text-[13px] font-bold leading-snug text-foreground">{finding.title}</h3>
        </div>
        <span className={cn("shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider", sev.cls)}>
          {sev.label}
        </span>
      </header>

      <dl className="mt-3 space-y-2">
        <div className="flex gap-2">
          <Ruler className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
          <div>
            <dt className="mono-label">Evidence</dt>
            <dd className="mt-0.5 text-[11.5px] leading-relaxed text-foreground">{finding.evidence.join(" · ")}</dd>
          </div>
        </div>
        <div className="flex gap-2">
          <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
          <div>
            <dt className="mono-label">Possible explanation</dt>
            <dd className="mt-0.5 text-[11.5px] leading-relaxed text-muted-foreground">{finding.explanation}</dd>
          </div>
        </div>
        <div className="flex gap-2">
          <Wrench className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
          <div>
            <dt className="mono-label">Recommended action</dt>
            <dd className="mt-0.5 text-[11.5px] leading-relaxed text-foreground">{finding.action}</dd>
          </div>
        </div>
      </dl>
    </article>
  );
}

export function HypothesisList({ hypotheses = [] }) {
  if (!hypotheses.length) return null;
  return (
    <div className="rounded-xl border border-warning/25 bg-warning/[0.05] p-3.5">
      <div className="flex items-center gap-2">
        <AlertTriangle className="h-3.5 w-3.5 text-warning" />
        <p className="font-display text-[12.5px] font-bold text-foreground">Unconfirmed possibilities</p>
      </div>
      <p className="mt-1 text-[10.5px] leading-snug text-muted-foreground">
        JIOPULSE cannot see operator infrastructure. These are plausible explanations, not findings.
      </p>
      <ul className="mt-2.5 space-y-2">
        {hypotheses.map((h) => (
          <li key={h.claim} className="rounded-lg border border-border/50 bg-background/30 p-2.5">
            <p className="flex items-start gap-1.5 text-[11.5px] font-semibold text-foreground">
              <ArrowRight className="mt-0.5 h-3 w-3 shrink-0 text-warning" />
              {h.claim}
            </p>
            <p className="mt-1 pl-4.5 text-[11px] leading-relaxed text-muted-foreground">{h.reasoning}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}