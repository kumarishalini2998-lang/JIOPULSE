import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { MessageSquarePlus, MessagesSquare, Search } from "lucide-react";
import PageHeader from "@/components/kit/PageHeader";
import Panel from "@/components/kit/Panel";
import SourceTag from "@/components/kit/SourceTag";
import EmptyState from "@/components/kit/EmptyState";
import ReportForm from "@/components/community/ReportForm";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useNetworkData } from "@/lib/useNetworkData";
import { withinRange } from "@/lib/analytics";
import { ISSUE_CATEGORIES, REPORT_STATUSES, SEVERITIES, issueLabel } from "@/lib/constants";
import { reportCounts } from "@/lib/reportFilters";
import { fmtDateTime, relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const selectCls =
  "h-8 rounded-lg border border-border/70 bg-secondary/60 px-2 text-[11.5px] text-foreground focus:border-accent/50 focus:outline-none";

const STATUS_STYLE = {
  approved: "border-primary/30 bg-primary/10 text-primary",
  open: "border-warning/30 bg-warning/10 text-warning",
  reviewing: "border-primary/30 bg-primary/10 text-primary",
  resolved: "border-success/30 bg-success/10 text-success",
};

export const Route = createFileRoute("/_authed/community")({
  head: () => ({ meta: [{ title: "Community Reports — JIOPULSE" }] }),
  component: CommunityPage,
});

function CommunityPage() {
  const { reports, refresh, loading, error, realReports } = useNetworkData();
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [severity, setSeverity] = useState("all");
  const [range, setRange] = useState("720");
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [detail, setDetail] = useState(null);

  const filtered = useMemo(() => {
    let list = withinRange(reports, Number(range), "occurred_at");
    if (category !== "all") list = list.filter((r) => r.issue_category === category);
    if (status !== "all") list = list.filter((r) => r.status === status);
    if (severity !== "all") list = list.filter((r) => r.severity === severity);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (r) =>
          (r.area_label || "").toLowerCase().includes(q) ||
          (r.description || "").toLowerCase().includes(q) ||
          issueLabel(r.issue_category).toLowerCase().includes(q),
      );
    }
    return list;
  }, [reports, category, status, severity, range, search]);

  const stats = useMemo(() => reportCounts(filtered), [filtered]);

  return (
    <div>
      <PageHeader
        eyebrow="Community"
        title="Community reports"
        subtitle="Approved public reports from JIOPULSE users, plus simulated records when enabled. Reports are mapped to coarse areas."
        actions={
          <Button onClick={() => setFormOpen(true)} size="sm" className="h-9 gap-1.5 bg-[hsl(215_100%_46%)] px-3 text-[12px] font-semibold hover:bg-[hsl(215_100%_42%)]">
            <MessageSquarePlus className="h-3.5 w-3.5" /> Report an issue
          </Button>
        }
      />

      {error && <p role="alert" className="mb-2 text-xs text-warning">Community feed unavailable: {error.message}</p>}
      <p className="mb-2 text-[10.5px] text-muted-foreground">Showing the newest 400 public reports at most; totals and filters below apply to this loaded view.</p>
      <div className="mb-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          { label: "Reports in view", value: stats.total },
          { label: "Approved (non-demo)", value: stats.approved },
          { label: "Resolved (all sources)", value: stats.resolved },
          { label: "Simulated reports", value: stats.demo },
        ].map((s) => (
          <div key={s.label} className="panel px-3 py-2.5">
            <p className="mono-label">{s.label}</p>
            <p className="telemetry mt-0.5 font-display text-[19px] font-extrabold text-foreground">{s.value}</p>
          </div>
        ))}
      </div>

      <Panel
        title="Report list"
        subtitle={`${filtered.length} matching report${filtered.length === 1 ? "" : "s"}`}
        icon={MessagesSquare}
        action={
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search area or text"
                aria-label="Search community reports"
                className="h-8 w-[150px] rounded-lg border border-border/70 bg-secondary/60 pl-7 pr-2 text-[11.5px] text-foreground placeholder:text-muted-foreground/70 focus:border-accent/50 focus:outline-none"
              />
            </div>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={selectCls} aria-label="Category">
              <option value="all">All categories</option>
              {ISSUE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className={selectCls} aria-label="Status">
              <option value="all">All statuses</option>
              {REPORT_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <select value={severity} onChange={(e) => setSeverity(e.target.value)} className={selectCls} aria-label="Severity">
              <option value="all">All severities</option>
              {SEVERITIES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <select value={range} onChange={(e) => setRange(e.target.value)} className={selectCls} aria-label="Time range">
              <option value="168">7 days</option>
              <option value="720">30 days</option>
              <option value="2160">90 days</option>
            </select>
          </div>
        }
      >
        {loading ? (
          <div className="space-y-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-lg bg-secondary/60" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={MessagesSquare}
            title="No reports match these filters"
            description="Widen the filters, or submit the first report for your area."
            action={
              <Button onClick={() => setFormOpen(true)} size="sm" className="h-8 gap-1 bg-primary px-3 text-[11.5px] font-semibold hover:bg-primary/90">
                <MessageSquarePlus className="h-3 w-3" /> Report an issue
              </Button>
            }
          />
        ) : (
          <>
            <div className="space-y-2 lg:hidden">
              {filtered.slice(0, 60).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setDetail(r)}
                  className="w-full rounded-xl border border-border/60 bg-secondary/25 p-3 text-left transition-colors hover:border-accent/30"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[12.5px] font-semibold text-foreground">{issueLabel(r.issue_category)}</p>
                    <SourceTag kind={r.source === "demo" ? "demo" : "user"} />
                  </div>
                  <p className="mt-1 text-[10.5px] text-muted-foreground">
                    {r.area_label || "Area withheld"} ·{" "}
                    {relativeTime(r.occurred_at || r.created_date)}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        "rounded border px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide",
                        r.severity === "high"
                          ? "border-critical/30 bg-critical/10 text-critical"
                          : r.severity === "moderate"
                            ? "border-warning/30 bg-warning/10 text-warning"
                            : "border-success/30 bg-success/10 text-success",
                      )}
                    >
                      {r.severity}
                    </span>
                    <span
                      className={cn(
                        "rounded border px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide",
                        STATUS_STYLE[r.status] || "border-border text-muted-foreground",
                      )}
                    >
                      {r.status}
                    </span>
                  </div>
                </button>
              ))}
            </div>

            <div className="hidden overflow-x-auto scroll-slim lg:block">
            <table className="w-full min-w-[720px] border-separate border-spacing-y-1 px-1">
              <thead>
                <tr className="text-left">
                  {["Issue", "Area", "Reported", "Severity", "Status", "Source"].map((h) => (
                    <th key={h} className="mono-label px-2.5 pb-1">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 60).map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => setDetail(r)}
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setDetail(r); } }}
                    className="cursor-pointer bg-secondary/25 transition-colors hover:bg-secondary/50"
                  >
                    <td className="rounded-l-lg px-2.5 py-2.5">
                      <p className="text-[11.5px] font-semibold text-foreground">{issueLabel(r.issue_category)}</p>
                      {r.description && <p className="mt-0.5 max-w-[220px] truncate text-[10.5px] text-muted-foreground">{r.description}</p>}
                    </td>
                    <td className="px-2.5 py-2.5 text-[11px] text-muted-foreground">{r.area_label || "—"}</td>
                    <td className="px-2.5 py-2.5 text-[11px] text-muted-foreground">{relativeTime(r.occurred_at || r.created_date)}</td>
                    <td className="px-2.5 py-2.5">
                      <span
                        className={cn(
                          "rounded border px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide",
                          r.severity === "high"
                            ? "border-critical/30 bg-critical/10 text-critical"
                            : r.severity === "moderate"
                              ? "border-warning/30 bg-warning/10 text-warning"
                              : "border-success/30 bg-success/10 text-success",
                        )}
                      >
                        {r.severity}
                      </span>
                    </td>
                    <td className="px-2.5 py-2.5">
                      <span className={cn("rounded border px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide", STATUS_STYLE[r.status] || "border-border text-muted-foreground")}>
                        {r.status}
                      </span>
                    </td>
                    <td className="rounded-r-lg px-2.5 py-2.5">
                      <SourceTag kind={r.source === "demo" ? "demo" : "user"} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </>
        )}
        {filtered.length > 60 && (
          <p className="mt-2 text-[10.5px] text-muted-foreground">Showing the 60 most recent of {filtered.length} reports.</p>
        )}
      </Panel>

      <ReportForm open={formOpen} onOpenChange={setFormOpen} onCreated={refresh} />

      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="border-border/70 bg-card sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-[15px] font-bold text-foreground">
              {detail ? issueLabel(detail.issue_category) : ""}
            </DialogTitle>
          </DialogHeader>
          {detail && (
            <div className="space-y-2.5 text-[11.5px]">
              <div className="flex flex-wrap items-center gap-1.5">
                <SourceTag kind={detail.source === "demo" ? "demo" : "user"} />
                <span className={cn("rounded border px-1.5 py-0.5 text-[9.5px] font-semibold uppercase", STATUS_STYLE[detail.status])}>
                  {detail.status}
                </span>
                <span className="rounded border border-border px-1.5 py-0.5 text-[9.5px] font-semibold uppercase text-muted-foreground">
                  {detail.severity}
                </span>
              </div>
              <p className="text-muted-foreground">{detail.description || "No description was provided."}</p>
              <dl className="grid grid-cols-2 gap-2 border-t border-border/50 pt-2.5">
                <div>
                  <dt className="mono-label">Area</dt>
                  <dd className="mt-0.5 text-foreground">{detail.area_label || "Withheld"}</dd>
                </div>
                <div>
                  <dt className="mono-label">Occurred</dt>
                  <dd className="mt-0.5 text-foreground">{fmtDateTime(detail.occurred_at || detail.created_date)}</dd>
                </div>
                <div>
                  <dt className="mono-label">Measured download (demo only)</dt>
                  <dd className="mt-0.5 text-foreground">
                    {detail.measured_download != null ? `${detail.measured_download} Mbps` : "Not provided"}
                  </dd>
                </div>
              </dl>
              {detail.source === "demo" && (
                <p className="rounded-lg border border-warning/25 bg-warning/[0.06] px-2.5 py-2 text-[10.5px] text-muted-foreground">
                  This is a simulated demo record included to demonstrate the community view.
                </p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {!realReports.some((r) => r.source !== "demo") && (
        <p className="mt-2.5 px-1 text-[10.5px] text-muted-foreground">
          No non-demo public reports are visible. New submissions require moderation before appearing here.
        </p>
      )}
    </div>
  );
}