import { CONNECTION_TYPES } from "@/lib/constants";
import { cn } from "@/lib/utils";

export default function ConnectionPicker({ value, onChange, provider, onProviderChange, disabled }) {
  return (
    <div className="space-y-3">
      <div>
        <p className="mono-label mb-2">Which network are you testing?</p>
        <div className="flex flex-wrap gap-1.5">
          {CONNECTION_TYPES.map((c) => {
            const active = c.value === value;
            return (
              <button
                key={c.value}
                type="button"
                disabled={disabled}
                onClick={() => onChange(c.value)}
                className={cn(
                  "rounded-lg border px-2.5 py-1.5 text-[11.5px] font-semibold transition-colors disabled:opacity-50",
                  active
                    ? "border-accent/50 bg-accent/12 text-foreground"
                    : "border-border/70 bg-secondary/40 text-muted-foreground hover:border-accent/25 hover:text-foreground",
                )}
                aria-pressed={active}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          value={provider}
          disabled={disabled}
          onChange={(e) => onProviderChange(e.target.value)}
          placeholder="Provider label (optional) — e.g. Jio Fiber"
          className="h-9 w-full rounded-lg border border-border/70 bg-secondary/40 px-3 text-[12.5px] text-foreground placeholder:text-muted-foreground/70 focus:border-accent/50 focus:outline-none disabled:opacity-50"
          maxLength={60}
        />
      </div>
    </div>
  );
}