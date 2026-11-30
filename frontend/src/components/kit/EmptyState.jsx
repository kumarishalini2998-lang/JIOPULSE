import { Inbox } from "lucide-react";
import { cn } from "@/lib/utils";

export default function EmptyState({ icon: Icon = Inbox, title, description, action, className }) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-xl border border-dashed border-border/70 bg-secondary/30 px-5 py-10 text-center", className)}>
      <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-accent/20 bg-accent/[0.07]">
        <Icon className="h-5 w-5 text-accent" />
      </span>
      <p className="mt-3.5 font-display text-[13.5px] font-bold text-foreground">{title}</p>
      {description && <p className="mt-1.5 max-w-sm text-[12px] leading-relaxed text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}