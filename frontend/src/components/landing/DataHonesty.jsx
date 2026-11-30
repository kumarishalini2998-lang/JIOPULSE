import { FlaskConical, Radio, Users } from "lucide-react";

const CLASSES = [
  {
    icon: Radio,
    tone: "text-accent border-accent/25 bg-accent/10",
    title: "Real browser measurements",
    body: "Produced live by your device against JIOPULSE endpoints. Reflected in Mbps and ms exactly as measured, including when the result is poor.",
    badge: "LIVE",
  },
  {
    icon: Users,
    tone: "text-primary border-primary/25 bg-primary/10",
    title: "Reports you submit",
    body: "Your issue reports and saved tests. Stored against your account, aggregated to coarse areas on the community map.",
    badge: "YOURS",
  },
  {
    icon: FlaskConical,
    tone: "text-warning border-warning/25 bg-warning/10",
    title: "Simulated demo records",
    body: "Clearly labelled sample data used to demonstrate the map, analytics and admin views before enough real reports exist.",
    badge: "DEMO",
  },
];

export default function DataHonesty() {
  return (
    <section className="border-t border-white/5 bg-secondary/40">
      <div className="mx-auto max-w-7xl px-5 py-16 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <p className="mono-label">Data integrity</p>
            <h2 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              Three kinds of data. Never mixed silently.
            </h2>
            <p className="mt-3 text-[14px] leading-relaxed text-muted-foreground">
              Network complaints fail when numbers are invented. JIOPULSE labels every figure with
              where it came from, and suppresses metrics it cannot genuinely measure — packet loss is
              reported as unavailable in-browser rather than faked.
            </p>
          </div>
          <div className="grid gap-3">
            {CLASSES.map((c) => (
              <div key={c.title} className="flex gap-4 rounded-xl border border-white/8 bg-card/70 p-4">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${c.tone}`}>
                  <c.icon className="h-4 w-4" />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-[14px] font-bold text-foreground">{c.title}</h3>
                    <span className="rounded border border-white/10 px-1.5 py-0.5 font-mono text-[8.5px] tracking-widest text-muted-foreground">
                      {c.badge}
                    </span>
                  </div>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">{c.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}