import { cn } from "@/lib/utils";

export default function Panel({ title, subtitle, action, icon: Icon, className, bodyClassName, children, dense }) {
  return (
    <section className={cn("panel overflow-hidden", className)}>
      {(title || action) && (
        <header className={cn("flex items-start justify-between gap-3 border-b border-border/50", dense ? "px-4 py-3" : "px-4 py-3.5 sm:px-5")}>
          <div className="min-w-0">
            {title && (
              <h2 className="flex items-center gap-2 font-display text-[13.5px] font-bold text-foreground">
                {Icon && <Icon className="h-3.5 w-3.5 text-accent" />}
                <span className="truncate">{title}</span>
              </h2>
            )}
            {subtitle && <p className="mt-0.5 text-[11.5px] leading-snug text-muted-foreground">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div className={cn(dense ? "p-3.5" : "p-4 sm:p-5", bodyClassName)}>{children}</div>
    </section>
  );
}