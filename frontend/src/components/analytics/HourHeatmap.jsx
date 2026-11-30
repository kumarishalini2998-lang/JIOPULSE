import { cn } from "@/lib/utils";

/**
 * Time-of-day profile. Intensity is the average measured value for that hour;
 * empty hours stay visibly empty rather than interpolated.
 */
export default function HourHeatmap({ profile = [], metric = "download" }) {
  const values = profile.map((p) => p[metric]).filter((v) => typeof v === "number");
  const max = values.length ? Math.max(...values) : 0;
  const min = values.length ? Math.min(...values) : 0;

  const tone = (v) => {
    if (typeof v !== "number") return "bg-secondary/40 text-muted-foreground/40";
    const t = max === min ? 0.6 : (v - min) / (max - min);
    if (metric === "ping") {
      if (t > 0.75) return "bg-critical/70 text-white";
      if (t > 0.5) return "bg-warning/70 text-[#1a1204]";
      if (t > 0.25) return "bg-warning/35 text-foreground";
      return "bg-success/40 text-foreground";
    }
    if (t > 0.75) return "bg-accent/70 text-[#04121a]";
    if (t > 0.5) return "bg-accent/45 text-foreground";
    if (t > 0.25) return "bg-primary/40 text-foreground";
    return "bg-primary/20 text-foreground";
  };

  return (
    <div>
      <div className="grid grid-cols-6 gap-1 sm:grid-cols-8 lg:grid-cols-12">
        {profile.map((p) => (
          <div
            key={p.hour}
            title={`${p.label} · ${p[metric] != null ? `${p[metric]}${metric === "ping" ? " ms" : " Mbps"}` : "no data"} · ${p.count} test(s)`}
            aria-label={`${p.label}: ${p[metric] != null ? `${p[metric]} ${metric === "ping" ? "milliseconds" : "megabits per second"}` : "no data"}, ${p.count} tests`}
            className={cn("rounded-md px-1 py-1.5 text-center transition-colors", tone(p[metric]))}
          >
            <p className="font-mono text-[8.5px] opacity-70">{String(p.hour).padStart(2, "0")}</p>
            <p className="telemetry text-[10px] font-bold">{p[metric] != null ? Math.round(p[metric]) : "–"}</p>
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <span className="mono-label">Low</span>
        <div className="flex flex-1 gap-0.5">
          {["bg-primary/20", "bg-primary/40", "bg-accent/45", "bg-accent/70"].map((c) => (
            <span key={c} className={cn("h-1.5 flex-1 rounded-full", c)} />
          ))}
        </div>
        <span className="mono-label">High</span>
      </div>
    </div>
  );
}