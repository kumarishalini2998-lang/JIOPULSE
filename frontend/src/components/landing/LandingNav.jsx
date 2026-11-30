import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import Logo from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";

const LINKS = [
  { label: "Platform", to: "/overview" },
  { label: "Speed test", to: "/speed-test" },
  { label: "Network map", to: "/map" },
  { label: "Analytics", to: "/analytics" },
];

export default function LandingNav() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 lg:px-8">
        <Link to="/" aria-label="JIOPULSE home">
          <Logo />
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className="rounded-lg px-3 py-2 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground"
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="hidden text-[13px] text-muted-foreground hover:text-foreground sm:inline-flex">
            <Link to="/login">Sign in</Link>
          </Button>
          <Button asChild size="sm" className="h-9 gap-1.5 bg-primary text-[13px] font-semibold hover:bg-primary/90">
            <Link to="/overview">
              Open platform
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}