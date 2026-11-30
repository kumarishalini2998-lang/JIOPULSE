import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import ChartTooltip from "@/components/kit/ChartTooltip";
import EmptyState from "@/components/kit/EmptyState";
import { bucketSeries } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { LineChart } from "lucide-react";

const METRICS = [
  { key: "download", label: "Download", unit: "Mbps", color: "#1677FF", name: "Download" },
  { key: "upload", label: "Upload", unit: "Mbps", color: "#9B8AFB", name: "Upload" },
  { key: "ping", label: "Latency", unit: "ms", color: "#F5B942", name: "Latency" },
  { key: "jitter", label: "Jitter", unit: "ms", color: "#F15B68", name: "Jitter" },
  { key: "score", label: "Score", unit: "/100", color: "#20D4F2", name: "Score" },
];

export default function TrendChart({ tests = [], range = "30d", height = 280 }) {
  const [metric, setMetric] = useState("download");
  const data = useMemo(() => bucketSeries(tests, range), [tests, range]);
  const active = METRICS.find((m) => m.key === metric);
  const hasData = data.some((d) => d[metric] != null);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-1">
        {METRICS.map((m) => (
          <button
            key={m.key}
            type="button"
            onClick={() => setMetric(m.key)}
            className={cn(
              "rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors",
              metric === m.key ? "bg-primary/15 text-foreground" : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground",
            )}
          >
            {m.label}
          </button>
        ))}
      </div>

      {hasData ? (
        <ResponsiveContainer width="100%" height={height}>
          <AreaChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: -18 }}>
            <defs>
              <linearGradient id={`trend-${metric}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={active.color} stopOpacity={0.4} />
                <stop offset="100%" stopColor={active.color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(147,164,189,0.12)" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "#93A4BD", fontSize: 10 }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
            <YAxis tick={{ fill: "#93A4BD", fontSize: 10 }} tickLine={false} axisLine={false} width={44} />
            <Tooltip content={<ChartTooltip units={{ [metric]: active.unit }} />} cursor={{ stroke: "rgba(32,212,242,0.25)" }} />
            <Area
              type="monotone"
              dataKey={metric}
              name={active.name}
              stroke={active.color}
              strokeWidth={2}
              fill={`url(#trend-${metric})`}
              dot={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      ) : (
        <EmptyState
          icon={LineChart}
          title={`No ${active.label.toLowerCase()} measurements in this period`}
          description="Run network tests across a few days to build a reliable trend."
          className="h-[240px]"
        />
      )}
    </div>
  );
}