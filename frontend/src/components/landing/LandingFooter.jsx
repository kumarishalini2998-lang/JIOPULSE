import { Link } from "@tanstack/react-router";
import Logo from "@/components/brand/Logo";

export default function LandingFooter() {
  return (
    <footer className="border-t border-white/5">
      <div className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <Logo />
            <p className="mt-4 text-[12.5px] leading-relaxed text-muted-foreground">
              JIOPULSE is an independent prototype for measuring and understanding personal network
              experience. It is not affiliated with, endorsed by, or connected to Jio or any operator
              network infrastructure.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-x-12 gap-y-2 text-[13px]">
            {[
              { label: "Overview", to: "/overview" },
              { label: "Speed test", to: "/speed-test" },
              { label: "AI diagnosis", to: "/diagnosis" },
              { label: "Network map", to: "/map" },
              { label: "Analytics", to: "/analytics" },
              { label: "Reports", to: "/reports" },
            ].map((l) => (
              <Link key={l.to} to={l.to} className="text-muted-foreground transition-colors hover:text-foreground">
                {l.label}
              </Link>
            ))}
          </div>
        </div>
        <div className="mt-10 flex flex-col gap-2 border-t border-white/5 pt-6 text-[11px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} JIOPULSE — independent network experience intelligence.</span>
          <span className="font-mono uppercase tracking-widest">Measure · Understand · Diagnose</span>
        </div>
      </div>
    </footer>
  );
}