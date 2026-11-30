import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { scoreTone } from "@/lib/score";

const TONES = {
  excellent: { from: "#20D4F2", to: "#24D18A" },
  good: { from: "#20D4F2", to: "#1677FF" },
  fair: { from: "#F5B942", to: "#F5B942" },
  poor: { from: "#F15B68", to: "#F5B942" },
  verypoor: { from: "#F15B68", to: "#F15B68" },
  none: { from: "#33456b", to: "#33456b" },
};

/**
 * Circular 0-100 score dial. Animated sweep, gradient stroke.
 */
export default function ScoreDial({
  value = null,
  size = 200,
  thickness = 12,
  label = "Experience Score",
  caption,
  className,
}) {
  const [shown, setShown] = useState(0);
  const hasValue = typeof value === "number" && Number.isFinite(value);
  const tone = hasValue ? scoreTone(value) : "none";
  const colors = TONES[tone] || TONES.none;

  useEffect(() => {
    const target = hasValue ? Math.max(0, Math.min(100, value)) : 0;
    let frame;
    const start = performance.now();
    const from = shown;
    const duration = 900;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(from + (target - from) * eased);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, shown)) / 100;
  const gid = `dial-${Math.round(size)}-${tone}`;

  return (
    <div className={cn("relative inline-flex items-center justify-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={gid} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={colors.from} />
            <stop offset="100%" stopColor={colors.to} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.07)" strokeWidth={thickness} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={`url(#${gid})`}
          strokeWidth={thickness}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${c}`}
          strokeDashoffset={c - c * pct}
          style={{ filter: hasValue ? `drop-shadow(0 0 10px ${colors.from}66)` : "none" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span
          className="telemetry font-display font-extrabold leading-none text-foreground"
          style={{ fontSize: size * 0.26 }}
        >
          {hasValue ? Math.round(shown) : "—"}
        </span>
        <span className="mono-label mt-1.5" style={{ fontSize: Math.max(8, size * 0.048) }}>
          {label}
        </span>
        {caption && (
          <span
            className="mt-1 font-semibold uppercase tracking-wider"
            style={{ fontSize: Math.max(9, size * 0.05), color: colors.from }}
          >
            {caption}
          </span>
        )}
      </div>
    </div>
  );
}