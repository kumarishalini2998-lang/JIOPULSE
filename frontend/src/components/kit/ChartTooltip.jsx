export default function ChartTooltip({ active, payload, label, units = {} }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-accent/25 bg-popover/95 px-2.5 py-2 shadow-panel backdrop-blur">
      <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <div className="mt-1 space-y-0.5">
        {payload
          .filter((p) => p.value != null)
          .map((p) => (
            <div key={p.dataKey} className="flex items-center gap-2 text-[11px]">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: p.color || p.stroke }} />
              <span className="text-muted-foreground">{p.name}</span>
              <span className="ml-auto font-mono tabular-nums text-foreground">
                {typeof p.value === "number" ? p.value.toFixed(p.value >= 100 ? 0 : 1) : p.value}
                {units[p.dataKey] ? ` ${units[p.dataKey]}` : ""}
              </span>
            </div>
          ))}
      </div>
    </div>
  );
}