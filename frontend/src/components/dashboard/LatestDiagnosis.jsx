import { Link } from "@tanstack/react-router";
import { ArrowRight, Brain, ShieldAlert, ShieldCheck, ShieldQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";
import SourceTag from "@/components/kit/SourceTag";
import { relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const SEVERITY = {
  none: { icon: ShieldCheck, cls: "text-success", ring: "border-success/30 bg-success/[0.07]" },
  low: { icon: ShieldCheck, cls: "text-success", ring: "border-success/30 bg-success/[0.07]" },
  moderate: { icon: ShieldAlert, cls: "text-warning", ring: "border-warning/30 bg-warning/[0.07]" },
  high: { icon: ShieldAlert, cls: "text-critical", ring: "border-critical/30 bg-critical/[0.07]" },
  unknown: { icon: ShieldQuestion, cls: "text-muted-foreground", ring: "border-border bg-secondary/50" },
};

export default function LatestDiagnosis({ diagnosis, test, usingDemo }) {
  if (!diagnosis) return null;
  const tone = SEVERITY[diagnosis.hasData ? diagnosis.severity : "unknown"] || SEVERITY.unknown;
  const Icon = tone.icon;

  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex items-start gap-2.5 rounded-lg border p-3", tone.ring)}>
        <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", tone.cls)} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="text-[12.5px] font-bold leading-snug text-foreground">{diagnosis.headline}</p>
            {test && <SourceTag kind={test.source === "demo" ? "demo" : "live"} />}
          </div>
          <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">{diagnosis.summary}</p>
        </div>
      </div>

      <div className="mt-2.5 flex items-center gap-3 text-[10.5px] text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-accent" />
          Evidence: {diagnosis.confidence}
        </span>
        <span>·</span>
        <span>{diagnosis.measuredCount} metrics measured</span>
        {test && (
          <>
            <span>·</span>
            <span>{relativeTime(test.created_date)}</span>
          </>
        )}
      </div>

      {diagnosis.recommendations?.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {diagnosis.recommendations.slice(0, 3).map((r) => (
            <li key={r} className="flex gap-2 text-[11.5px] leading-relaxed text-muted-foreground">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" />
              {r}
            </li>
          ))}
        </ul>
      )}

      <Button
        asChild
        variant="outline"
        size="sm"
        className="mt-auto w-full gap-1.5 border-border/80 bg-white/[0.02] text-[12px] font-semibold hover:bg-white/5"
      >
        <Link to="/diagnosis">
          <Brain className="h-3.5 w-3.5" />
          Full diagnosis
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </Button>
    </div>
  );
}