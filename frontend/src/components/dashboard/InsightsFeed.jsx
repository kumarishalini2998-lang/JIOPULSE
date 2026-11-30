import { AlertTriangle, CheckCircle2, Info, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

const TONES = {
  success: { icon: CheckCircle2, cls: "border-success/25 bg-success/[0.06]", iconCls: "text-success" },
  warning: { icon: AlertTriangle, cls: "border-warning/25 bg-warning/[0.06]", iconCls: "text-warning" },
  critical: { icon: AlertTriangle, cls: "border-critical/25 bg-critical/[0.06]", iconCls: "text-critical" },
  muted: { icon: Info, cls: "border-border/70 bg-secondary/40", iconCls: "text-muted-foreground" },
  trend: { icon: TrendingUp, cls: "border-accent/25 bg-accent/[0.06]", iconCls: "text-accent" },
};

export default function InsightsFeed({ insights = [] }) {
  if (!insights.length) return null;
  return (
    <ul className="space-y-2">
      {insights.map((insight, i) => {
        const tone = TONES[insight.tone] || TONES.muted;
        const Icon = tone.icon;
        return (
          <li key={`${insight.title}-${i}`} className={cn("flex gap-2.5 rounded-lg border p-2.5", tone.cls)}>
            <Icon className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", tone.iconCls)} />
            <div className="min-w-0">
              <p className="text-[12px] font-semibold leading-snug text-foreground">{insight.title}</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{insight.body}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}