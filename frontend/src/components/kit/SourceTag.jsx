import { cn } from "@/lib/utils";

const STYLES = {
  live: { label: "Live", cls: "border-accent/30 bg-accent/10 text-accent" },
  demo: { label: "Demo", cls: "border-warning/30 bg-warning/10 text-warning" },
  user: { label: "Submitted", cls: "border-primary/30 bg-primary/10 text-primary" },
  measured: { label: "Measured", cls: "border-accent/30 bg-accent/10 text-accent" },
  unavailable: { label: "Unavailable", cls: "border-border bg-secondary/60 text-muted-foreground" },
  estimate: { label: "Estimate", cls: "border-warning/30 bg-warning/10 text-warning" },
};

export default function SourceTag({ kind = "live", label, className }) {
  const style = STYLES[kind] || STYLES.live;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.14em]",
        style.cls,
        className,
      )}
    >
      {label || style.label}
    </span>
  );
}