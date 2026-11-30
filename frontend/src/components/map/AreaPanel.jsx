import { X, MapPin, Clock } from "lucide-react";
import { issueLabel } from "@/lib/constants";
import { fmtDate, fmtDateTime, relativeTime } from "@/lib/format";

const BAR_COLORS = {
  slow_internet: "bg-warning",
  frequent_disconnects: "bg-critical",
  high_latency: "bg-warning",
  unstable_network: "bg-critical",
  no_connection: "bg-critical",
  poor_upload: "bg-warning",
  poor_indoor: "bg-[#9B8AFB]",
  location_issue: "bg-primary",
  other: "bg-muted-foreground",
};

export default function AreaPanel({ area, onClose }) {
  if (!area) return null;
  const entries = Object.entries(area.counts).sort((a, b) => b[1] - a[1]);
  const max = entries[0]?.[1] || 1;

  return (
    <div className="panel h-full p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="mono-label">Selected area</p>
          <h3 className="mt-0.5 flex items-center gap-1.5 font-display text-[14px] font-bold leading-snug text-foreground">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-accent" />
            <span className="truncate">{area.area}</span>
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-white/5 hover:text-foreground"
          aria-label="Close area details"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-lg border border-border/60 bg-secondary/30 px-2.5 py-2">
          <p className="mono-label">Reports</p>
          <p className="telemetry mt-0.5 font-display text-[17px] font-bold text-foreground">{area.count}</p>
        </div>
        <div className="rounded-lg border border-border/60 bg-secondary/30 px-2.5 py-2">
          <p className="mono-label">High severity</p>
          <p className="telemetry mt-0.5 font-display text-[17px] font-bold text-foreground">{area.highCount}</p>
        </div>
      </div>

      <div className="mt-3">
        <p className="mono-label">Reported issue distribution</p>
        <ul className="mt-1.5 space-y-1.5">
          {entries.map(([key, count]) => (
            <li key={key}>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-muted-foreground">{issueLabel(key)}</span>
                <span className="font-mono tabular-nums text-foreground">{count}</span>
              </div>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/[0.07]">
                <div className={`h-full rounded-full ${BAR_COLORS[key] || "bg-accent"}`} style={{ width: `${(count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-3 space-y-1.5 border-t border-border/50 pt-3 text-[11px]">
        <p className="flex items-center gap-1.5 text-muted-foreground">
          <Clock className="h-3 w-3 shrink-0 text-accent" />
          {area.from && area.to ? (
            <span>
              {fmtDate(area.from)} → {fmtDate(area.to)}
            </span>
          ) : (
            <span>Time range unavailable</span>
          )}
        </p>
        <p className="text-muted-foreground">
          Most common: <span className="font-semibold text-foreground">{issueLabel(area.mostCommon)}</span>
        </p>
      </div>

      <div className="mt-3 rounded-lg border border-border/50 bg-background/30 px-2.5 py-2">
        <p className="mono-label">Experience summary</p>
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
          {area.severityRatio >= 0.4
            ? "Reports here skew towards high-severity problems. Treat this area as a hotspot of reported experience, not a confirmed network fault."
            : area.severityRatio >= 0.2
              ? "A mix of moderate and low severity reports — some users are clearly affected more than others."
              : "Reports here are mostly low severity, suggesting a generally usable experience with occasional issues."}
        </p>
      </div>

      <ul className="mt-3 space-y-1.5">
        {area.reports.slice(0, 3).map((r) => (
          <li key={r.id} className="rounded-lg border border-border/50 bg-secondary/25 px-2.5 py-2">
            <p className="text-[11px] font-semibold text-foreground">{issueLabel(r.issue_category)}</p>
            <p className="mt-0.5 text-[10.5px] leading-snug text-muted-foreground">{r.description || "No description provided."}</p>
            <p className="mt-1 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
              {relativeTime(r.created_date)} · {r.source === "demo" ? "DEMO" : "SUBMITTED"}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}