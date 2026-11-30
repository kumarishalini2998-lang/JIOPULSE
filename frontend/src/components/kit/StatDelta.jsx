import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Trend badge. `invert` flips the colour meaning for metrics where lower is
 * better (latency, jitter, issue counts).
 */
export default function StatDelta({ value, suffix = "%", invert = false, label, className }) {
  if (value == null || !Number.isFinite(value)) {
    return (
      <span className={cn("inline-flex items-center gap-1 text-[10.5px] font-medium text-muted-foreground", className)}>
        <Minus className="h-3 w-3" /> No trend
      </span>
    );
  }
  const flat = Math.abs(value) < 1;
  const good = invert ? value < 0 : value > 0;
  const Icon = flat ? Minus : value > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10.5px] font-semibold tabular-nums",
        flat
          ? "bg-secondary text-muted-foreground"
          : good
            ? "bg-success/10 text-success"
            : "bg-critical/10 text-critical",
        className,
      )}
    >
      <Icon className="h-3 w-3" />
      {Math.abs(value).toFixed(1)}
      {suffix}
      {label && <span className="ml-0.5 font-normal opacity-70">{label}</span>}
    </span>
  );
}