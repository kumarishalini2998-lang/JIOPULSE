import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, ExternalLink, FileText, Headset, LifeBuoy, Plus } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/kit/PageHeader";
import Panel from "@/components/kit/Panel";
import EmptyState from "@/components/kit/EmptyState";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useNetworkData } from "@/lib/useNetworkData";
import { supportAPI } from "@/api/restClient";
import { diagnose } from "@/lib/diagnosis";
import { OFFICIAL_SUPPORT_LINKS, connectionLabel } from "@/lib/constants";
import { fmtDateTime, fmtMs, fmtSpeed } from "@/lib/format";

const GUIDES = [
  {
    id: "slow",
    title: "My connection is slower than it should be",
    steps: [
      "Run a JIOPULSE test twice: once next to the router and once where you normally work.",
      "If the second test is much slower, the problem is your Wi-Fi coverage rather than the line.",
      "Pause cloud backups, OS updates and streaming on other devices, then retest.",
      "Retest once between 19:00–22:00 and once mid-morning to see whether peak hours are the cause.",
    ],
  },
  {
    id: "latency",
    title: "Calls and games lag even though speed looks fine",
    steps: [
      "Check latency and jitter, not just download speed — lag is a latency problem.",
      "Prefer a wired connection or 5 GHz Wi-Fi for anything real-time.",
      "Close background sync tools; a saturated uplink inflates latency for everything else.",
      "Retest and compare jitter: consistently high jitter points at an unstable local link.",
    ],
  },
  {
    id: "drops",
    title: "The connection keeps dropping",
    steps: [
      "Note the exact times of each drop — a pattern is the strongest evidence you can give support.",
      "Check that the router's power adapter and cabling are seated and not overheating.",
      "Watch whether drops coincide with a specific device joining the network.",
      "Run a test after a drop and save it; the measured request failure rate may help describe the problem.",
    ],
  },
  {
    id: "wifi",
    title: "Wi-Fi is weak in some rooms",
    steps: [
      "Test in each room and save the results; compare the readings and note which room each test came from separately.",
      "Move the router away from metal, mirrors and thick walls, and off the floor.",
      "Switch to the 5 GHz band nearby and 2.4 GHz further away.",
      "Consider a mesh node or powerline adapter if a room is consistently below 10 Mbps.",
    ],
  },
  {
    id: "evidence",
    title: "How to collect evidence before contacting support",
    steps: [
      "Run and save at least three tests across different times of day.",
      "Generate the JIOPULSE diagnostic report — it contains metrics, score, diagnosis and recommendations.",
      "Write down the exact times of outages and what you were doing.",
      "Log a private JIOPULSE case here, and keep any operator reference separately.",
    ],
  },
  {
    id: "router",
    title: "Router and line basics worth checking",
    steps: [
      "Restart the router and wait two full minutes before retesting.",
      "Check the router's status lights for a red or amber WAN/Internet indicator.",
      "Confirm nothing is limiting bandwidth: parental controls, QoS rules or a VPN.",
      "If speed is normal on ethernet but poor on Wi-Fi, the line is likely fine and the local wireless link is the issue.",
    ],
  },
];


export const Route = createFileRoute("/_authed/jiocare")({
  head: () => ({ meta: [{ title: "JioCare Assistant — JIOPULSE" }] }),
  component: JioCarePage,
});

function JioCarePage() {


  const { latest, tests, hasReal } = useNetworkData({ testLimit: 40 });
  const [cases, setCases] = useState([]);
  const [loadingCases, setLoadingCases] = useState(true);
  const [form, setForm] = useState({ issue_summary: "" });
  const [caseError, setCaseError] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadCases = async () => {
    setLoadingCases(true);
    try {
      setCases(await supportAPI.listComplaints(100));
      setCaseError(null);
    } catch (err) {
      setCaseError(err);
      setCases([]);
    } finally { setLoadingCases(false); }
  };
  useEffect(() => { loadCases(); }, []);

  const dx = useMemo(
    () =>
      diagnose(
        {
          download: latest?.download_mbps,
          upload: latest?.upload_mbps,
          ping: latest?.ping_ms,
          jitter: latest?.jitter_ms,
          requestFailurePct: latest?.requestFailurePct ?? latest?.request_failure_pct,
          latencySamples: latest?.latencySamples ?? latest?.latency_samples,
        },
        tests.filter((t) => t.id !== latest?.id && t.source === latest?.source && t.connection_type === latest?.connection_type).slice(0, 10),
        { connectionLabel: connectionLabel(latest?.connection_type) },
      ),
    [latest, tests],
  );

  const addCase = async (e) => {
    e.preventDefault();
    if (!form.issue_summary.trim()) return toast.error("Describe the issue first");
    setBusy(true);
    try {
      const created = await supportAPI.createComplaint(form.issue_summary.trim());
      setCases((items) => [created, ...items]);
      setForm({ issue_summary: "" });
      toast.success("Private JIOPULSE case logged; not submitted to Jio");
    } catch (err) { toast.error(err.message || "Could not save the case"); }
    finally { setBusy(false); }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Resolve"
        title="JioCare Assistant"
        subtitle="Turn network problems into actionable next steps — and into evidence you can hand to support."
        actions={
          <Button asChild size="sm" className="h-9 gap-1.5 bg-primary px-3 text-[12px] font-semibold hover:bg-primary/90">
            <Link to="/reports">
              <FileText className="h-3.5 w-3.5" /> Generate report
            </Link>
          </Button>
        }
      />

      <div className="grid gap-2.5 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-2.5">
          <Panel title="Your evidence summary" subtitle={latest?.source === "demo" ? "Simulated example — not evidence for support" : "Stored measurements for a support conversation"} icon={Headset}>
            {latest ? (
              <>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    { label: "Download", value: latest.download_mbps != null ? `${fmtSpeed(latest.download_mbps)} Mbps` : "—" },
                    { label: "Upload", value: latest.upload_mbps != null ? `${fmtSpeed(latest.upload_mbps)} Mbps` : "—" },
                    { label: "Latency", value: latest.ping_ms != null ? `${fmtMs(latest.ping_ms)} ms` : "—" },
                    { label: "Score", value: latest.score != null ? `${latest.score}/100` : "—" },
                  ].map((m) => (
                    <div key={m.label} className="rounded-lg border border-border/60 bg-secondary/30 px-2.5 py-2">
                      <p className="mono-label">{m.label}</p>
                      <p className="telemetry mt-0.5 text-[13px] font-bold text-foreground">{m.value}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-3 rounded-lg border border-accent/20 bg-accent/[0.05] p-3">
                  <p className="mono-label">Current diagnosis</p>
                  <p className="mt-1 text-[12.5px] font-semibold text-foreground">{dx.headline}</p>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">{dx.summary}</p>
                </div>

                <div className="mt-3">
                  <p className="mono-label mb-1.5">Plain-language summary you can read out</p>
                  <p className="rounded-lg border border-border/60 bg-background/40 p-2.5 text-[11.5px] leading-relaxed text-muted-foreground">
                    "{latest.source === "demo" ? "A simulated test from" : "I measured my connection on"} {fmtDateTime(latest.created_date)} on {connectionLabel(latest.connection_type)}. My
                    download was {latest.download_mbps != null ? `${fmtSpeed(latest.download_mbps)} Mbps` : "not measured"}, upload{" "}
                    {latest.upload_mbps != null ? `${fmtSpeed(latest.upload_mbps)} Mbps` : "not measured"} and latency{" "}
                    {latest.ping_ms != null ? `${fmtMs(latest.ping_ms)} ms` : "not measured"}.{" "}
                    {dx.findings[0] ? dx.findings[0].explanation : "No issue was detected in the available measured metrics."}"
                  </p>
                </div>
              </>
            ) : (
              <EmptyState
                icon={LifeBuoy}
                title="No measurement to summarise"
                description="Run a test first so the assistant has evidence to work with."
                action={
                  <Button asChild size="sm" className="h-8 bg-primary px-3 text-[11.5px] font-semibold hover:bg-primary/90">
                    <Link to="/speed-test">Run a network test</Link>
                  </Button>
                }
              />
            )}
          </Panel>

          <Panel title="Troubleshooting guides" subtitle="Practical fixes ordered by how often they work" icon={BookOpen}>
            <Accordion type="single" collapsible className="w-full">
              {GUIDES.map((g) => (
                <AccordionItem key={g.id} value={g.id} className="border-border/50">
                  <AccordionTrigger className="py-2.5 text-left text-[12.5px] font-semibold text-foreground hover:no-underline">
                    {g.title}
                  </AccordionTrigger>
                  <AccordionContent>
                    <ol className="space-y-1.5 pl-1">
                      {g.steps.map((s, i) => (
                        <li key={s} className="flex gap-2 text-[11.5px] leading-relaxed text-muted-foreground">
                          <span className="font-mono text-[10px] text-accent">{i + 1}</span>
                          {s}
                        </li>
                      ))}
                    </ol>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </Panel>
        </div>

        <div className="space-y-2.5">
          <Panel title="Private support cases" subtitle="Server-synced JIOPULSE case log — not filed with Jio" icon={FileText}>
            <form onSubmit={addCase} className="space-y-2">
              <textarea value={form.issue_summary} onChange={(e) => setForm({ issue_summary: e.target.value })}
                maxLength={2000} required placeholder="Describe your network issue" aria-label="Issue description"
                className="min-h-20 w-full rounded-lg border border-border/70 bg-secondary/40 p-2 text-xs" />
              <Button type="submit" disabled={busy} size="sm"><Plus className="mr-1 h-3 w-3" /> Log private case</Button>
            </form>
            {caseError && <p role="alert" className="mt-2 text-xs text-critical">Could not load cases: {caseError.message}</p>}
            {loadingCases ? <p className="mt-3 text-xs">Loading cases…</p> : !caseError && !cases.length ? <p className="mt-3 text-xs text-muted-foreground">No cases logged yet.</p> : null}
            <ul className="mt-3 space-y-2">{cases.map((c) => <li key={c.id} className="rounded-lg border border-border/60 p-2 text-xs">
              <p className="font-mono font-semibold">{c.reference_number} · {c.status}</p>
              <p className="mt-1 whitespace-pre-wrap break-words text-muted-foreground">{c.issue_description}</p>
              <p className="mt-1 text-muted-foreground">{fmtDateTime(c.created_at)} · Local JIOPULSE record, not an operator reference</p>
            </li>)}</ul>
            <p className="mt-2 text-[10px] text-muted-foreground">Case status is server-owned; this API does not support edits or deletion.</p>
          </Panel>

          <Panel title="Official support resources" subtitle="Links to the operator's own help pages" icon={ExternalLink}>
            <ul className="space-y-1.5">
              {OFFICIAL_SUPPORT_LINKS.map((l) => (
                <li key={l.href}>
                  <a
                    href={l.href}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-secondary/25 px-2.5 py-2 text-[11.5px] hover:border-accent/30"
                  >
                    <span>
                      <span className="block font-semibold text-foreground">{l.label}</span>
                      <span className="block text-[10px] text-muted-foreground">{l.note}</span>
                    </span>
                    <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground" />
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-2.5 text-[10px] leading-relaxed text-muted-foreground">
              JIOPULSE has no integration with any operator's complaint system. It prepares your evidence; you file the
              complaint yourself.
            </p>
          </Panel>

          {!hasReal && latest && (
            <p className="px-1 text-[10.5px] text-muted-foreground">
              The summary above uses a simulated demo record. Do not present it as your own evidence; run a real test first.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
