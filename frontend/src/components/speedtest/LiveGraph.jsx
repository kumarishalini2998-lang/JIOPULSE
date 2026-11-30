import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import ChartTooltip from "@/components/kit/ChartTooltip";

export default function LiveGraph({ series = [], height = 140 }) {
  const data = series.map((s, i) => ({ i, mbps: s.mbps, phase: s.phase }));
  if (data.length < 2) {
    return (
      <div className="flex h-[140px] items-center justify-center rounded-lg border border-dashed border-border/60 bg-secondary/20">
        <p className="text-[11.5px] text-muted-foreground">Live throughput samples appear here while the test runs</p>
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: -24 }}>
        <defs>
          <linearGradient id="liveFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#20D4F2" stopOpacity={0.45} />
            <stop offset="100%" stopColor="#20D4F2" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="rgba(147,164,189,0.1)" vertical={false} />
        <XAxis dataKey="i" hide />
        <YAxis tick={{ fill: "#93A4BD", fontSize: 9 }} tickLine={false} axisLine={false} width={40} />
        <Tooltip content={<ChartTooltip units={{ mbps: "Mbps" }} />} />
        <Area type="monotone" dataKey="mbps" name="Throughput" stroke="#20D4F2" strokeWidth={1.8} fill="url(#liveFill)" isAnimationActive={false} dot={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}