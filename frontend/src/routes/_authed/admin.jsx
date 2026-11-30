import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Activity, Database, FlaskConical, Globe2, Server, ShieldCheck, TrendingUp } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import PageHeader from "@/components/kit/PageHeader";
import Panel from "@/components/kit/Panel";
import SourceTag from "@/components/kit/SourceTag";
import ChartTooltip from "@/components/kit/ChartTooltip";
import IssueDonut from "@/components/analytics/IssueDonut";
import AreaComparison from "@/components/analytics/AreaComparison";
import AdminGate from "@/components/admin/AdminGate";
import { useNetworkData } from "@/lib/useNetworkData";
import { areaStats } from "@/lib/analytics";
import { issueLabel } from "@/lib/constants";
import { adminAPI } from "@/api/restClient";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthContext";

export const Route = createFileRoute("/_authed/admin")({
  head: () => ({ meta: [{ title: "Network Intelligence — JIOPULSE" }] }),
  component: AdminPage,
});

function AdminPage() {
  const { user } = useAuth();
  const { tests, reports, realTests, realReports } = useNetworkData();
  const [counts, setCounts] = useState({ tests: null, reports: null, users: null });
  const [statsError, setStatsError] = useState(false);
  const [queue, setQueue] = useState([]);
  const [queueFilter, setQueueFilter] = useState("pending");
  const [queueError, setQueueError] = useState(null);
  const [queueLoading, setQueueLoading] = useState(false);
  const [moderating, setModerating] = useState(null);
  const [revision, setRevision] = useState(0);
  const [cases, setCases] = useState([]);
  const [caseFilter, setCaseFilter] = useState("submitted");
  const [caseLoading, setCaseLoading] = useState(false);
  const [caseError, setCaseError] = useState(null);
  const [updatingCase, setUpdatingCase] = useState(null);
  const [caseNotes, setCaseNotes] = useState({});
  useEffect(() => {
    if (user?.role !== "admin") return;
    let active = true;
    setCaseLoading(true);
    setCaseError(null);
    adminAPI.cases(caseFilter === "all" ? undefined : caseFilter)
      .then((rows) => { if (active) { setCases(rows); setCaseNotes(Object.fromEntries(rows.map((c) => [c.id, c.internal_notes || ""]))); } })
      .catch((err) => { if (active) { setCases([]); setCaseError(err); } })
      .finally(() => { if (active) setCaseLoading(false); });
    return () => { active = false; };
  }, [user?.role, caseFilter, revision]);
  const saveCase = async (caseRow, status) => {
    if (!window.confirm(`Set case ${caseRow.reference_number} to ${status}?`)) return;
    setUpdatingCase(caseRow.id);
    try {
      await adminAPI.updateCase(caseRow.id, status, caseNotes[caseRow.id]);
      toast.success("Case saved");
      setRevision((n) => n + 1);
    } catch (err) { toast.error(err.message || "Could not update case"); }
    finally { setUpdatingCase(null); }
  };
  useEffect(() => {
    if (user?.role !== "admin") return;
    let active = true;
    setQueueLoading(true);
    setQueueError(null);
    adminAPI.reports(queueFilter === "all" ? undefined : queueFilter)
      .then((rows) => { if (active) setQueue(rows); })
      .catch((err) => { if (active) { setQueue([]); setQueueError(err); } })
      .finally(() => { if (active) setQueueLoading(false); });
    return () => { active = false; };
  }, [user?.role, queueFilter, revision]);
  const moderate = async (report, status) => {
    if (!window.confirm(`Set report ${report.id} to ${status}?`)) return;
    setModerating(report.id);
    try {
      await adminAPI.moderateReport(report.id, status);
      toast.success(`Report ${status}`);
      setRevision((n) => n + 1);
    } catch (err) {
      toast.error(err.message || "Moderation failed");
    } finally { setModerating(null); }
  };

  useEffect(() => {
    let active = true;
    if (user?.role !== "admin") return;
    setStatsError(false);
    adminAPI.stats()
      .then((stats) => {
        if (active) setCounts({ tests: stats.total_tests, reports: stats.total_reports, users: stats.total_users });
      })
      .catch(() => {
        if (active) {
          setCounts({ tests: null, reports: null, users: null });
          setStatsError(true);
        }
      });
    return () => {
      active = false;
    };
  }, [user?.role, revision]);

  const areas = useMemo(() => areaStats(reports), [reports]);
  const demoReports = reports.filter((r) => r.source === "demo").length;
  const demoAreaCount = areas.filter((a) => a.reports.every((r) => r.source === "demo")).length;

  const dailyTrend = useMemo(() => {
    const days = [];
    for (let i = 13; i >= 0; i -= 1) {
      const end = Date.now() - i * 86400000;
      const start = end - 86400000;
      const count = reports.filter((r) => {
        const t = new Date(r.occurred_at || r.created_date).getTime();
        return t > start && t <= end;
      }).length;
      days.push({
        label: new Date(end).toLocaleDateString("en-IN", { day: "2-digit", month: "short", timeZone: "Asia/Kolkata" }),
        reports: count,
      });
    }
    return days;
  }, [reports]);

  const hotspots = areas.slice(0, 5);

  return (
    <AdminGate>
    <div>
      <PageHeader
        eyebrow="Admin"
        title="Network intelligence view"
        subtitle="Platform-wide counts and a separate view of your own measurements plus the public community feed. No operator network access."
        actions={<SourceTag kind="demo" label={`${demoReports} demo records`} />}
      />

      {statsError && <p role="alert" className="mb-2.5 rounded-lg border border-warning/30 bg-warning/10 p-3 text-[12px] text-warning">Platform-wide counts could not be loaded. The visible charts below are not platform-wide.</p>}
      <div className="mb-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          { label: "Platform real tests", value: counts.tests ?? "—", icon: Activity },
          { label: "Platform reports (all statuses)", value: counts.reports ?? "—", icon: Globe2 },
          { label: "Registered users", value: counts.users ?? "—", icon: ShieldCheck },
          { label: "Visible area clusters", value: areas.length, icon: Database },
        ].map((s) => (
          <div key={s.label} className="panel px-3 py-2.5">
            <div className="flex items-center justify-between">
              <p className="mono-label">{s.label}</p>
              <s.icon className="h-3.5 w-3.5 text-accent" />
            </div>
            <p className="telemetry mt-1 font-display text-[22px] font-extrabold text-foreground">
              {s.value}
            </p>
          </div>
        ))}
      </div>

      <Panel title="Private support case queue" subtitle="Admin-only app cases; these are not Jio service requests. Up to 100 newest records." icon={ShieldCheck}>
        <label className="text-xs">Status <select aria-label="Case status filter" className="ml-2 rounded border border-border bg-secondary p-1" value={caseFilter} onChange={(e) => setCaseFilter(e.target.value)}>
          {['submitted', 'in_progress', 'resolved', 'closed', 'all'].map((status) => <option key={status} value={status}>{status}</option>)}
        </select></label>
        {caseError && <p role="alert" className="mt-2 text-xs text-critical">Could not load cases: {caseError.message}</p>}
        {caseLoading ? <p className="mt-2 text-xs">Loading cases…</p> : !caseError && !cases.length ? <p className="mt-2 text-xs">No cases in this status.</p> : null}
        <ul className="mt-2 space-y-2">{cases.map((c) => <li key={c.id} className="rounded-lg border border-border/60 p-3 text-xs">
          <p className="font-semibold">{c.reference_number} · {c.status}</p>
          <p className="mt-1 whitespace-pre-wrap break-words text-muted-foreground">{c.issue_description}</p>
          <label className="mt-2 block">Internal notes (not visible to case owner)
            <textarea aria-label={`Internal notes for ${c.reference_number}`} maxLength={2000} value={caseNotes[c.id] ?? ""} onChange={(e) => setCaseNotes((notes) => ({ ...notes, [c.id]: e.target.value }))} className="mt-1 block min-h-16 w-full rounded border border-border bg-secondary p-2" />
          </label>
          <div className="mt-2 flex flex-wrap gap-2">{['submitted', 'in_progress', 'resolved', 'closed'].map((status) => <Button key={status} size="sm" variant="outline" disabled={!!updatingCase} onClick={() => saveCase(c, status)}>{status === c.status ? 'Save notes' : `Set ${status}`}</Button>)}</div>
        </li>)}</ul>
      </Panel>
      <Panel title="Moderation queue" subtitle="Admin-only server records; decisions are saved before the queue refreshes (up to 100 newest records)." icon={ShieldCheck}>
        <label className="text-xs">Status <select aria-label="Moderation status" className="ml-2 rounded border border-border bg-secondary p-1" value={queueFilter} onChange={(e) => setQueueFilter(e.target.value)}>
          {['pending', 'approved', 'rejected', 'resolved', 'all'].map((status) => <option key={status} value={status}>{status}</option>)}
        </select></label>
        {queueError && <p role="alert" className="mt-2 text-xs text-critical">Could not load moderation queue: {queueError.message}</p>}
        {queueLoading ? <p className="mt-2 text-xs">Loading reports…</p> : !queueError && !queue.length ? <p className="mt-2 text-xs">No reports in this status.</p> : null}
        <ul className="mt-2 space-y-2">{queue.map((report) => <li key={report.id} className="rounded-lg border border-border/60 p-3 text-xs">
          <p className="font-semibold">{report.issue_type} · {report.severity} · {report.status} {report.is_demo ? '· DEMO' : ''}</p>
          <p className="mt-1 break-words text-muted-foreground">{report.description || 'No description'} · {new Date(report.created_at).toLocaleString()}</p>
          <div className="mt-2 flex flex-wrap gap-2">{['approved', 'rejected', 'resolved', 'pending'].filter((status) => status !== report.status).map((status) => <Button key={status} variant="outline" size="sm" disabled={!!moderating} onClick={() => moderate(report, status)}>{status}</Button>)}</div>
        </li>)}</ul>
      </Panel>
      <div className="mt-2.5 grid gap-2.5 xl:grid-cols-[1.6fr_1fr]">
        <Panel title="Daily reporting trend" subtitle="Visible community feed (including demo when enabled), last 14 days" icon={TrendingUp}>
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={dailyTrend} margin={{ top: 6, right: 4, bottom: 0, left: -24 }}>
              <CartesianGrid stroke="rgba(147,164,189,0.12)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: "#93A4BD", fontSize: 9.5 }} tickLine={false} axisLine={false} interval={1} />
              <YAxis tick={{ fill: "#93A4BD", fontSize: 9.5 }} tickLine={false} axisLine={false} width={36} allowDecimals={false} />
              <Tooltip content={<ChartTooltip units={{ reports: "reports" }} />} cursor={{ fill: "rgba(32,212,242,0.06)" }} />
              <Bar dataKey="reports" name="Reports" fill="#20D4F2" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Data source breakdown" subtitle="Every figure is attributable" icon={FlaskConical}>
          <ul className="space-y-2">
            {[
              { label: "Visible tests (yours, non-demo)", value: realTests.filter((t) => t.source !== "demo").length, kind: "live" },
              { label: "Visible demo tests", value: tests.filter((t) => t.source === "demo").length, kind: "demo" },
              { label: "Visible approved reports", value: realReports.filter((r) => r.source !== "demo").length, kind: "user" },
              { label: "Demo reports", value: demoReports, kind: "demo" },
            ].map((row) => (
              <li key={row.label} className="flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-secondary/25 px-2.5 py-2">
                <span className="flex items-center gap-2 text-[11.5px] text-foreground">
                  <SourceTag kind={row.kind} />
                  {row.label}
                </span>
                <span className="font-mono text-[11.5px] tabular-nums text-foreground">{row.value}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2.5 text-[10px] leading-relaxed text-muted-foreground">
            {demoAreaCount} of {areas.length} clusters are entirely simulated. Simulated records are never presented as customer
            data and are never counted as real measurements.
          </p>
        </Panel>
      </div>

      <div className="mt-2.5 grid gap-2.5 xl:grid-cols-2">
        <Panel title="Issue categories" subtitle="Visible community feed, including demo when enabled" icon={Globe2}>
          <IssueDonut reports={reports} />
        </Panel>

        <Panel title="Geographic hotspots" subtitle="Visible community feed, including demo when enabled" icon={Globe2}>
          <AreaComparison areas={areas} limit={6} />
          {hotspots.length > 0 && (
            <p className="mt-3 border-t border-border/50 pt-2.5 text-[10.5px] leading-relaxed text-muted-foreground">
              Top hotspot: <span className="font-semibold text-foreground">{hotspots[0].area}</span> with {hotspots[0].count}{" "}
              reports, most often {issueLabel(hotspots[0].mostCommon).toLowerCase()}.
            </p>
          )}
        </Panel>
      </div>

      <div className="mt-2.5 grid gap-2.5 xl:grid-cols-[1.6fr_1fr]">
        <Panel title="Service connections" subtitle="No live health checks are run on this page" icon={Server}>
          <ul className="space-y-1.5">
            {[
              { name: "Measurement endpoints (latency / download / upload)", state: "Not checked" },
              { name: "Entity storage (tests, reports, diagnoses)", state: "Not checked" },
              { name: "Geospatial aggregation", state: "Not checked" },
              { name: "AI diagnosis service", state: "Not checked" },
              { name: "Operator network telemetry", state: "Not connected" },
            ].map((s) => (
              <li key={s.name} className="flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-secondary/25 px-2.5 py-2">
                <span className="text-[11.5px] text-foreground">{s.name}</span>
                <span
                  className="flex items-center gap-1.5 text-[10px] font-semibold text-muted-foreground"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" />
                  {s.state}
                </span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Scope of this page" subtitle="What it can and cannot see" icon={ShieldCheck}>
          <ul className="space-y-1.5 text-[11px] leading-relaxed text-muted-foreground">
            <li>· Platform-wide counts require admin access; charts use your tests and the visible public reports.</li>
            <li>· No access to Jio network infrastructure, towers or accounts.</li>
            <li>· Hotspots describe reported experience, not confirmed faults.</li>
            <li>· Demo records are included only while demo mode is on.</li>
            <li>· Public report responses omit account identifiers; descriptions are user-provided.</li>
          </ul>
        </Panel>
      </div>
    </div>
    </AdminGate>
  );
}