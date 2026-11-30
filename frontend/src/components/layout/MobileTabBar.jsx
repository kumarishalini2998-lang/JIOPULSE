import { Link, useRouterState } from "@tanstack/react-router";
import { MOBILE_ITEMS } from "@/lib/nav";
import { cn } from "@/lib/utils";

export default function MobileTabBar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border/70 bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
      <ul className="grid grid-cols-5">
        {MOBILE_ITEMS.map((item) => {
          const active = pathname === item.to;
          return (
            <li key={item.to}>
              <Link
                to={item.to}
                className="flex flex-col items-center gap-1 py-2.5"
                aria-current={active ? "page" : undefined}
              >
                <span
                  className={cn(
                    "flex h-8 w-12 items-center justify-center rounded-lg transition-colors",
                    active ? "bg-primary/15" : "",
                  )}
                >
                  <item.icon className={cn("h-[18px] w-[18px]", active ? "text-accent" : "text-muted-foreground")} />
                </span>
                <span className={cn("text-[10px] font-medium", active ? "text-foreground" : "text-muted-foreground")}>
                  {item.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}