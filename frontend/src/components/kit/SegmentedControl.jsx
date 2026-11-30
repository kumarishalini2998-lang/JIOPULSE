import { cn } from "@/lib/utils";

export default function SegmentedControl({ options, value, onChange, size = "sm", className }) {
  return (
    <div className={cn("inline-flex items-center gap-0.5 rounded-lg border border-border/70 bg-secondary/60 p-0.5", className)}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cn(
              "rounded-md font-semibold transition-colors",
              size === "sm" ? "px-2.5 py-1 text-[11px]" : "px-3 py-1.5 text-[12px]",
              active ? "bg-primary text-white shadow-[0_4px_14px_-6px_rgba(22,119,255,0.9)]" : "text-muted-foreground hover:text-foreground",
            )}
            aria-pressed={active}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}