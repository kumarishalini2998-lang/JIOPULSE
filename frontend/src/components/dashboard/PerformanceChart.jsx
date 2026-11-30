import { useMemo, useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import SegmentedControl from "@/components/kit/SegmentedControl";
import ChartTooltip from "@/components/kit/ChartTooltip";
import EmptyState from "@/components/kit/EmptyState";
import { bucketSeries } from "@/lib/analytics";
import { TIME_RANGES } from "@/lib/constants";
import { BarChart3 } from "lucide-react";

export default function PerformanceChart({ tests = [], defaultRange = "7d", height = 260, showLatency = true }) {
  const [range, setRange] = useState(defaultRange);
  const data = useMemo(() => bucketSeries(tests, range), [tests, range]);
  const hasData = data.some((d) => d.download != null || d.upload != null || d.ping != null);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-[10.5px]">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-[#1677FF]" /> Download
          </span>
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-[#9B8AFB]" /> Upload
          </span>
          {showLatency && (
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F5B942]" /> Latency
            </span>
          )}
        </div>
        <SegmentedControl options={TIME_RANGES.map((r) => ({ value: r.value, label: r.label }))} value={range} onChange={setRange} />
      </div>

      {hasData ? (
        <ResponsiveContainer width="100%" height={height}>
          <ComposedChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: -18 }}>
            <defs>
              <linearGradient id="dlFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1677FF" stopOpacity={0.35} />
                <stop offset="100%" stopColor="#1677FF" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="ulFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#9B8AFB" stopOpacity={0.25} />
                <stop offset="100%" stopColor="#9B8AFB" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(147,164,189,0.12)" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: "#93A4BD", fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
              minTickGap={22}
            />
            <YAxis tick={{ fill: "#93A4BD", fontSize: 10 }} tickLine={false} axisLine={false} width={44} />
            <Tooltip content={<ChartTooltip units={{ download: "Mbps", upload: "Mbps", ping: "ms" }} />} cursor={{ stroke: "rgba(32,212,242,0.25)" }} />
            <Area type="monotone" dataKey="download" name="Download" stroke="#1677FF" strokeWidth={2} fill="url(#dlFill)" dot={false} />
            <Area type="monotone" dataKey="upload" name="Upload" stroke="#9B8AFB" strokeWidth={1.6} fill="url(#ulFill)" dot={false} />
            {showLatency && (
              <Line type="monotone" dataKey="ping" name="Latency" stroke="#F5B942" strokeWidth={1.4} strokeDasharray="4 3" dot={false} />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      ) : (
        <EmptyState
          icon={BarChart3}
          title="No measurements in this period"
          description="Run a network test to start building your performance timeline."
          className="h-[240px]"
        />
      )}
    </div>
  );
}