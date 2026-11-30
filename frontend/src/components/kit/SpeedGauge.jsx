import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const START = -135;
const SWEEP = 270;

function polar(cx, cy, r, angle) {
  const rad = (angle * Math.PI) / 180;
  return [cx + r * Math.sin(rad), cy - r * Math.cos(rad)];
}

function arcPath(cx, cy, r, from, to) {
  const [x1, y1] = polar(cx, cy, r, from);
  const [x2, y2] = polar(cx, cy, r, to);
  const large = Math.abs(to - from) > 180 ? 1 : 0;
  return `M${x1.toFixed(2)},${y1.toFixed(2)} A${r},${r} 0 ${large} 1 ${x2.toFixed(2)},${y2.toFixed(2)}`;
}

/**
 * The signature JIOPULSE gauge: 270° arc, gradient sweep, needle and live
 * readout. Purely presentational — the caller supplies the measured value.
 */
export default function SpeedGauge({
  value = 0,
  max = 100,
  unit = "Mbps",
  label = "Download",
  size = 300,
  active = false,
  caption,
  decimals = 1,
}) {
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const target = Number.isFinite(value) ? value : 0;
    let frame;
    const from = shown;
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - start) / 850);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(from + (target - from) * eased);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, max]);

  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - size * 0.075;
  const pct = Math.max(0, Math.min(1, shown / (max || 1)));
  const endAngle = START + SWEEP * pct;
  const arcLen = (Math.PI * r * SWEEP) / 180;
  const needleAngle = START + SWEEP * pct;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <div
        className={cn(
          "pointer-events-none absolute inset-0 rounded-full blur-2xl transition-opacity",
          active ? "bg-primary/25 opacity-100" : "bg-primary/10 opacity-60",
        )}
      />
      <svg width={size} height={size} className="relative">
        <defs>
          <linearGradient id="jp-gauge" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#1677FF" />
            <stop offset="55%" stopColor="#20D4F2" />
            <stop offset="100%" stopColor="#24D18A" />
          </linearGradient>
        </defs>

        <path d={arcPath(cx, cy, r, START, START + SWEEP)} stroke="rgba(255,255,255,0.07)" strokeWidth={size * 0.05} fill="none" strokeLinecap="round" />
        <path
          d={arcPath(cx, cy, r, START, START + SWEEP)}
          stroke="url(#jp-gauge)"
          strokeWidth={size * 0.05}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={arcLen}
          strokeDashoffset={arcLen * (1 - pct)}
          style={{ filter: "drop-shadow(0 0 8px rgba(32,212,242,0.5))", transition: "stroke-dashoffset 120ms linear" }}
        />

        {Array.from({ length: 11 }).map((_, i) => {
          const angle = START + (SWEEP / 10) * i;
          const [x1, y1] = polar(cx, cy, r - size * 0.045, angle);
          const [x2, y2] = polar(cx, cy, r - size * 0.075, angle);
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(147,164,189,0.35)" strokeWidth="1" />;
        })}

        <g style={{ transform: `rotate(${needleAngle}deg)`, transformOrigin: `${cx}px ${cy}px`, transition: "transform 120ms linear" }}>
          <line x1={cx} y1={cy} x2={cx} y2={cy - r + size * 0.11} stroke="#F3F7FF" strokeWidth={size * 0.008} strokeLinecap="round" />
          <circle cx={cx} cy={cy - r + size * 0.11} r={size * 0.012} fill="#20D4F2" />
        </g>
        <circle cx={cx} cy={cy} r={size * 0.035} fill="#0D1729" stroke="rgba(32,212,242,0.5)" strokeWidth="1.5" />

        <text
          x={cx}
          y={cy + size * 0.1}
          textAnchor="middle"
          className="font-display"
          style={{ fill: "#F3F7FF", fontSize: size * 0.19, fontWeight: 800, letterSpacing: "-0.03em" }}
        >
          {shown.toFixed(decimals)}
        </text>
        <text x={cx} y={cy + size * 0.165} textAnchor="middle" style={{ fill: "#93A4BD", fontSize: size * 0.045, fontWeight: 600 }}>
          {unit}
        </text>
        <text
          x={cx}
          y={cy + size * 0.255}
          textAnchor="middle"
          style={{ fill: "#20D4F2", fontSize: size * 0.036, letterSpacing: "0.16em", fontWeight: 700 }}
        >
          {String(label).toUpperCase()}
        </text>
      </svg>
      {caption && (
        <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[10.5px] font-medium text-muted-foreground">{caption}</span>
      )}
    </div>
  );
}