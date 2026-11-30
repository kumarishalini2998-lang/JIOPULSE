import { cn } from "@/lib/utils";
import { scoreTone } from "@/lib/score";

const TONE_BG = {
  excellent: "bg-success",
  good: "bg-accent",
  fair: "bg-warning",
  poor: "bg-critical",
  verypoor: "bg-critical",
  none: "bg-muted-foreground",
};

export default function ScoreBars({ contributions = [], className }) {
  if (!contributions.length) return null;
  return (
    <ul className={cn("space-y-2.5", className)}>
      {contributions.map((c) => (
        <li key={c.key}>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[11.5px] font-medium text-foreground">{c.label}</span>
            <span className="font-mono text-[10px] text-muted-foreground">
              {Math.round(c.weight * 100)}% weight
            </span>
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.07]">
              <div
                className={cn("h-full rounded-full transition-[width] duration-700", TONE_BG[scoreTone(c.subscore)])}
                style={{ width: `${Math.max(3, c.subscore)}%` }}
              />
            </div>
            <span className="w-8 text-right font-mono text-[10.5px] tabular-nums text-foreground">{c.subscore}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}