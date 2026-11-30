import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronsLeft, ChevronsRight, Activity } from "lucide-react";
import Logo from "@/components/brand/Logo";
import { NAV_ITEMS } from "@/lib/nav";
import { useAuth } from "@/lib/AuthContext";
import { cn } from "@/lib/utils";

export default function Sidebar({ collapsed, onToggle }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const items = NAV_ITEMS.filter((i) => !i.adminOnly || isAdmin);

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-sidebar-border bg-gradient-to-b from-sidebar via-sidebar to-[hsl(222_60%_7%)] shadow-[inset_-1px_0_0_rgba(32,212,242,0.1)] backdrop-blur-xl transition-[width] duration-200 lg:flex",
        collapsed ? "w-[76px]" : "w-[248px]",
      )}
    >
      <div className={cn("flex h-16 items-center border-b border-sidebar-border", collapsed ? "justify-center px-2" : "px-4")}>
        <Link to="/overview" aria-label="JIOPULSE overview">
          <Logo collapsed={collapsed} />
        </Link>
      </div>

      <nav className="scroll-slim flex-1 overflow-y-auto px-2.5 py-4">
        {!collapsed && <p className="mono-label px-2.5 pb-2">Workspace</p>}
        <ul className="space-y-0.5">
          {items.map((item) => {
            const active = pathname === item.to;
            return (
              <li key={item.to}>
                <Link
                  to={item.to}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-[13px] font-medium transition-colors",
                    collapsed && "justify-center px-0",
                    active
                      ? "bg-gradient-to-r from-accent/[0.16] via-primary/[0.1] to-transparent text-foreground shadow-[inset_0_0_0_1px_rgba(32,212,242,0.16)]"
                      : "text-muted-foreground hover:bg-white/[0.05] hover:text-foreground",
                  )}
                >
                  {active && (
                    <span className="absolute left-0 top-1/2 h-6 w-[2.5px] -translate-y-1/2 rounded-full bg-gradient-to-b from-accent to-primary shadow-[0_0_14px_rgba(32,212,242,0.95)]" />
                  )}
                  <item.icon
                    className={cn(
                      "h-[17px] w-[17px] shrink-0",
                      active ? "text-accent drop-shadow-[0_0_6px_rgba(32,212,242,0.65)]" : "text-muted-foreground group-hover:text-foreground",
                    )}
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-sidebar-border p-2.5">
        {!collapsed ? (
          <div className="rounded-xl border border-success/20 bg-success/[0.06] px-3 py-2.5">
            <div className="flex items-center gap-2">
              <Activity className="h-3.5 w-3.5 text-success" />
              <span className="text-[11.5px] font-semibold text-foreground">Measurement service</span>
            </div>
            <p className="mt-1 text-[10.5px] leading-snug text-muted-foreground">
              Edge probes online · browser measurement available
            </p>
          </div>
        ) : (
          <div className="flex justify-center py-1">
            <span className="h-2 w-2 rounded-full bg-success shadow-[0_0_8px_#24D18A]" />
          </div>
        )}
        <button
          type="button"
          onClick={onToggle}
          className={cn(
            "mt-2 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-white/[0.04] hover:text-foreground",
            collapsed && "justify-center px-0",
          )}
        >
          {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
          {!collapsed && "Collapse"}
        </button>
      </div>
    </aside>
  );
}