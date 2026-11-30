import { issueLabel } from "@/lib/constants";
import { cn } from "@/lib/utils";

export default function AreaComparison({ areas = [], limit = 7 }) {
  const rows = areas.slice(0, limit);
  if (!rows.length) {
    return <p className="py-6 text-center text-[11.5px] text-muted-foreground">No area data available yet.</p>;
  }
  const max = Math.max(...rows.map((r) => r.count));

  return (
    <ul className="space-y-2">
      {rows.map((a) => (
        <li key={a.area}>
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate text-[11.5px] font-medium text-foreground">{a.area}</span>
            <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
              {a.count} · {issueLabel(a.mostCommon)}
            </span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
            <div
              className={cn(
                "h-full rounded-full",
                a.severityRatio >= 0.4 ? "bg-critical" : a.severityRatio >= 0.2 ? "bg-warning" : "bg-accent",
              )}
              style={{ width: `${Math.max(6, (a.count / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}