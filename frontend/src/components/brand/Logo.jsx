import { cn } from "@/lib/utils";

export default function Logo({ collapsed = false, className }) {
  return (
    <div className={cn("flex items-center gap-2.5 select-none", className)}>
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent text-[13px] font-extrabold tracking-tight text-white shadow-glow">
        JP
        <span className="absolute inset-0 rounded-xl ring-1 ring-inset ring-white/25" />
      </span>
      {!collapsed && (
        <span className="leading-none">
          <span className="block font-display text-[15px] font-extrabold tracking-tight text-foreground">
            JIO<span className="text-accent">PULSE</span>
          </span>
          <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.22em] text-muted-foreground">
            Network Intel
          </span>
        </span>
      )}
    </div>
  );
}