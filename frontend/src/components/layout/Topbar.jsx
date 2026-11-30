import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Menu, Search, Bell, Gauge, Sun, Moon, LogOut, Settings, ChevronRight, X } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import Logo from "@/components/brand/Logo";
import GlobalSearch from "@/components/layout/GlobalSearch";
import { NAV_ITEMS, PAGE_TITLES } from "@/lib/nav";
import { useAuth } from "@/lib/AuthContext";
import { usePrefs } from "@/lib/prefs";
import { communityAPI } from "@/api/restClient";
import { issueLabel } from "@/lib/constants";
import { relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function Topbar({ mobileNav, setMobileNav }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { user, logout } = useAuth();
  const { prefs, update } = usePrefs();
  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);
  const [notices, setNotices] = useState([]);

  const page = PAGE_TITLES[pathname] || { title: "JIOPULSE", crumb: "Workspace" };

  useEffect(() => {
    let active = true;
    communityAPI.list(4)
      .then((items) => {
        if (active) setNotices(Array.isArray(items) ? items : []);
      })
      .catch(() => {
        if (active) setNotices([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const initials = (user?.full_name || user?.email || "JP")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-30 border-b border-accent/10 bg-background/70 shadow-[0_18px_44px_-36px_#000] backdrop-blur-2xl">
      <div className="flex h-14 items-center gap-2 px-3 sm:h-16 sm:gap-3 sm:px-6">
        <button
          type="button"
          onClick={() => setMobileNav(true)}
          className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-white/5 hover:text-foreground lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="lg:hidden">
          <Logo />
        </div>

        <div className="hidden min-w-0 items-center gap-1.5 lg:flex">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">JIOPULSE</span>
          <ChevronRight className="h-3 w-3 text-muted-foreground/60" />
          <span className="text-[12px] text-muted-foreground">{page.crumb}</span>
          <ChevronRight className="h-3 w-3 text-muted-foreground/60" />
          <span className="truncate font-display text-[13.5px] font-bold text-foreground">{page.title}</span>
        </div>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="hidden h-9 items-center gap-2 rounded-lg border border-border/70 bg-secondary/60 px-3 text-[12.5px] text-muted-foreground transition-colors hover:border-accent/30 hover:text-foreground md:flex"
          >
            <Search className="h-3.5 w-3.5" />
            <span>Search JIOPULSE</span>
            <kbd className="ml-6 rounded border border-border px-1.5 py-0.5 font-mono text-[9px]">⌘K</kbd>
          </button>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-white/5 hover:text-foreground md:hidden"
            aria-label="Search"
          >
            <Search className="h-4 w-4" />
          </button>

          <Button
            asChild
            size="sm"
            className="hidden h-9 gap-1.5 rounded-lg bg-gradient-to-r from-primary to-[hsl(203_100%_50%)] px-3 text-[12.5px] font-semibold shadow-[0_0_22px_-6px_rgba(22,119,255,0.9)] hover:opacity-90 sm:inline-flex"
          >
            <Link to="/speed-test">
              <Gauge className="h-3.5 w-3.5" />
              Run test
            </Link>
          </Button>

          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="relative flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-white/5 hover:text-foreground"
                aria-label="Latest community activity"
              >
                <Bell className="h-4 w-4" />

              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-[320px] border-border/70 bg-popover p-0">
              <div className="flex items-center justify-between border-b border-border/60 px-3.5 py-2.5">
                <span className="font-display text-[12.5px] font-bold text-foreground">Latest community activity</span>
                <span className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">
                  {notices.length} recent
                </span>
              </div>
              <div className="max-h-[300px] overflow-y-auto">
                {notices.length === 0 ? (
                  <p className="px-3.5 py-6 text-center text-[12px] text-muted-foreground">
                    No approved community reports available yet.
                  </p>
                ) : (
                  notices.map((n) => (
                    <div key={n.id} className="border-b border-border/40 px-3.5 py-2.5 last:border-0">
                      <p className="text-[12px] font-semibold text-foreground">{issueLabel(n.issue_category)}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {n.area_label || "Area withheld"} · {relativeTime(n.created_date)}
                      </p>
                    </div>
                  ))
                )}
              </div>
              <Link
                to="/community"
                className="block border-t border-border/60 px-3.5 py-2.5 text-center text-[11.5px] font-semibold text-accent hover:bg-white/[0.03]"
              >
                Open community reports
              </Link>
            </PopoverContent>
          </Popover>

          <button
            type="button"
            onClick={() => update({ theme: prefs.theme === "dark" ? "light" : "dark" })}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-white/5 hover:text-foreground"
            aria-label="Toggle theme"
          >
            {prefs.theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-accent/30 bg-gradient-to-br from-primary/70 to-accent/60 text-[11px] font-bold text-white shadow-[0_0_18px_-4px_rgba(32,212,242,0.75)]"
                aria-label="Account menu"
              >
                {initials}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 border-border/70 bg-popover">
              <DropdownMenuLabel className="pb-1">
                <span className="block text-[12.5px] font-semibold text-foreground">{user?.full_name || "JIOPULSE user"}</span>
                <span className="block truncate text-[11px] font-normal text-muted-foreground">{user?.email}</span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate({ to: "/settings" })}>
                <Settings className="mr-2 h-3.5 w-3.5" /> Settings
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate({ to: "/reports" })}>
                <Gauge className="mr-2 h-3.5 w-3.5" /> Diagnostic reports
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={logout} className="text-critical focus:text-critical">
                <LogOut className="mr-2 h-3.5 w-3.5" /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <GlobalSearch open={searchOpen} onOpenChange={setSearchOpen} />

      <Sheet open={mobileNav} onOpenChange={setMobileNav}>
        <SheetContent side="left" className="w-[280px] border-sidebar-border bg-sidebar p-0">
          <SheetHeader className="flex h-16 flex-row items-center justify-between border-b border-sidebar-border px-4">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <Logo />
            <button
              type="button"
              onClick={() => setMobileNav(false)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-white/5"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
          </SheetHeader>
          <nav className="scroll-slim h-[calc(100vh-64px)] overflow-y-auto p-2.5">
            <ul className="space-y-0.5">
              {NAV_ITEMS.filter((i) => !i.adminOnly || user?.role === "admin").map((item) => {
                const active = pathname === item.to;
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      onClick={() => setMobileNav(false)}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] font-medium",
                        active ? "bg-primary/12 text-foreground" : "text-muted-foreground",
                      )}
                    >
                      <item.icon className={cn("h-[17px] w-[17px]", active ? "text-accent" : "text-muted-foreground")} />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </SheetContent>
      </Sheet>
    </header>
  );
}