import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import EmptyState from "@/components/kit/EmptyState";
import { PieChart as PieIcon } from "lucide-react";
import { issueChartData } from "@/lib/analytics";

export default function IssueDonut({ reports = [], height = 200 }) {
  const data = issueChartData(reports);
  const total = data.reduce((s, d) => s + d.value, 0);

  if (!data.length) {
    return (
      <EmptyState
        icon={PieIcon}
        title="No issue reports in this period"
        description="Community issue distribution appears once reports exist."
        className="h-[200px]"
      />
    );
  }

  return (
    <div className="flex flex-col items-center gap-3 sm:flex-row">
      <div className="relative" style={{ width: height, height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="label" innerRadius="62%" outerRadius="92%" paddingAngle={2} stroke="none">
              {data.map((d) => (
                <Cell key={d.key} fill={d.fill} />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) =>
                active && payload?.length ? (
                  <div className="rounded-lg border border-accent/25 bg-popover/95 px-2.5 py-1.5 text-[11px] shadow-panel">
                    <span className="text-muted-foreground">{payload[0].name}: </span>
                    <span className="font-semibold text-foreground">{payload[0].value}</span>
                  </div>
                ) : null
              }
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="telemetry font-display text-[20px] font-extrabold text-foreground">{total}</span>
          <span className="mono-label">reports</span>
        </div>
      </div>

      <ul className="w-full flex-1 space-y-1.5">
        {data.map((d) => (
          <li key={d.key} className="flex items-center gap-2 text-[11px]">
            <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: d.fill }} />
            <span className="min-w-0 flex-1 truncate text-muted-foreground">{d.label}</span>
            <span className="font-mono tabular-nums text-foreground">{d.value}</span>
            <span className="w-9 text-right font-mono text-[10px] text-muted-foreground">
              {Math.round((d.value / total) * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}