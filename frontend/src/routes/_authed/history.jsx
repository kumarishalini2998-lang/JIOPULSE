import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowDownUp, Download, GitCompareArrows, History as HistoryIcon, Search } from "lucide-react";
import PageHeader from "@/components/kit/PageHeader";
import Panel from "@/components/kit/Panel";
import SourceTag from "@/components/kit/SourceTag";
import EmptyState from "@/components/kit/EmptyState";
import ScoreBars from "@/components/kit/ScoreBars";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useNetworkData } from "@/lib/useNetworkData";
import { withinRange } from "@/lib/analytics";
import { computeScore, qualityLabel } from "@/lib/score";
import { connectionLabel } from "@/lib/constants";
import { downloadCsv, fmtDateTime, fmtMs, fmtSpeed, relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;

export const Route = createFileRoute("/_authed/history")({
  head: () => ({ meta: [{ title: "Experience History — JIOPULSE" }] }),
  component: HistoryPage,
});

function scoreColor(score) {
  if (score == null) return "text-muted-foreground";
  if (score >= 75) return "text-success";
  if (score >= 50) return "text-warning";
  return "text-critical";
}

function HistoryPage() {
  const { tests, loading, hasReal, error } = useNetworkData({ testLimit: 500 });
  const [search, setSearch] = useState("");
  const [range, setRange] = useState("2160");
  const [sort, setSort] = useState("date_desc");
  const [source, setSource] = useState("all");
  const [page, setPage] = useState(0);
  const [detail, setDetail] = useState(null);
  const [selected, setSelected] = useState([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const filtered = useMemo(() => {
    let list = range === "all" ? [...tests] : withinRange(tests, Number(range));
    if (source !== "all") list = list.filter((t) => (source === "live" ? t.source !== "demo" : t.source === "demo"));
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (t) =>
          connectionLabel(t.connection_type).toLowerCase().includes(q) ||
          (t.area_label || "").toLowerCase().includes(q) ||
          (t.isp_name || t.provider_label || "").toLowerCase().includes(q),
      );
    }
    const by = {
      date_desc: (a, b) => new Date(b.created_date) - new Date(a.created_date),
      date_asc: (a, b) => new Date(a.created_date) - new Date(b.created_date),
      download_desc: (a, b) => (b.download_mbps || 0) - (a.download_mbps || 0),
      score_desc: (a, b) => (b.score || 0) - (a.score || 0),
      ping_asc: (a, b) => (a.ping_ms || 1e9) - (b.ping_ms || 1e9),
    };
    return [...list].sort(by[sort] || by.date_desc);
  }, [tests, range, source, search, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  useEffect(() => {
    if (page >= pages) setPage(pages - 1);
  }, [page, pages]);

  const toggleSelect = (id) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id].slice(-2)));
  };

  const compareItems = useMemo(() => selected.map((id) => filtered.find((t) => t.id === id)).filter(Boolean), [selected, filtered]);

  const exportCsv = () => {
    downloadCsv(
      `jiopulse-history-${Date.now()}.csv`,
      filtered,
      [
        { label: "Date", value: (r) => fmtDateTime(r.created_date) },
        { label: "Network", value: (r) => connectionLabel(r.connection_type) },
        { label: "Area", value: (r) => r.area_label || "" },
        { label: "Download Mbps", value: (r) => r.download_mbps ?? "" },
        { label: "Upload Mbps", value: (r) => r.upload_mbps ?? "" },
        { label: "Ping ms", value: (r) => r.ping_ms ?? "" },
        { label: "Jitter ms", value: (r) => r.jitter_ms ?? "" },
        { label: "Score", value: (r) => r.score ?? "" },
        { label: "Status", value: (r) => r.status || "" },
        { label: "Source", value: (r) => (r.source === "demo" ? "DEMO" : "MEASURED") },
      ],
    );
  };

  return (
    <div>
      <PageHeader
        eyebrow="Track"
        title="Experience history"
        subtitle="Newest 500 stored measurements, searchable and comparable. Simulated demo records are labelled and can be hidden."
        actions={
          <>
            <Button onClick={exportCsv} disabled={!filtered.length} size="sm" variant="outline" className="h-9 gap-1.5 border-border/80 bg-white/[0.02] px-3 text-[12px] font-semibold hover:bg-white/5">
              <Download className="h-3.5 w-3.5" /> Export CSV
            </Button>
            <Button
              onClick={() => setCompareOpen(true)}
              disabled={compareItems.length !== 2}
              size="sm"
              className="h-9 gap-1.5 bg-primary px-3 text-[12px] font-semibold hover:bg-primary/90"
            >
              <GitCompareArrows className="h-3.5 w-3.5" /> Compare ({compareItems.length}/2)
            </Button>
          </>
        }
      />

      {error && <p role="alert" className="mb-2 text-sm text-warning">History could not be loaded: {error.message}</p>}
      <Panel
        title="Stored measurements"
        subtitle={`${filtered.length} test${filtered.length === 1 ? "" : "s"} in view · newest 500 stored tests fetched`}
        icon={HistoryIcon}
        action={
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                placeholder="Search network or area"
                className="h-8 w-[160px] rounded-lg border border-border/70 bg-secondary/60 pl-7 pr-2 text-[11.5px] text-foreground placeholder:text-muted-foreground/70 focus:border-accent/50 focus:outline-none"
              />
            </div>
            <select value={range} onChange={(e) => { setRange(e.target.value); setPage(0); }} className="h-8 rounded-lg border border-border/70 bg-secondary/60 px-2 text-[11.5px] text-foreground focus:border-accent/50 focus:outline-none" aria-label="Date range">
              <option value="all">All time</option>
              <option value="168">Last 7 days</option>
              <option value="720">Last 30 days</option>
              <option value="2160">Last 90 days</option>
            </select>
            <select value={source} onChange={(e) => { setSource(e.target.value); setPage(0); }} className="h-8 rounded-lg border border-border/70 bg-secondary/60 px-2 text-[11.5px] text-foreground focus:border-accent/50 focus:outline-none" aria-label="Data source">
              <option value="all">All sources</option>
              <option value="live">Measured only</option>
              <option value="demo">Demo only</option>
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="h-8 rounded-lg border border-border/70 bg-secondary/60 px-2 text-[11.5px] text-foreground focus:border-accent/50 focus:outline-none" aria-label="Sort">
              <option value="date_desc">Newest first</option>
              <option value="date_asc">Oldest first</option>
              <option value="download_desc">Fastest download</option>
              <option value="score_desc">Best score</option>
              <option value="ping_asc">Lowest latency</option>
            </select>
          </div>
        }
      >
        {loading ? (
          <div className="space-y-2">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-secondary/60" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={HistoryIcon}
            title={error ? "History unavailable" : "No measurements stored yet"}
            description={hasReal ? "No test matches these filters." : "Run a network test and save it to start your history."}
          />
        ) : (
          <>
            <div className="space-y-2 lg:hidden">
              {current.map((t) => (
                <div
                  key={t.id}
                  className="w-full rounded-xl border border-border/60 bg-secondary/25 p-3 text-left"
                >
                  <div className="flex items-start justify-between gap-2">
                    <input type="checkbox" checked={selected.includes(t.id)} onChange={() => toggleSelect(t.id)} aria-label={`Select test ${t.id} for comparison`} />
                    <div className="min-w-0">
                      <p className="text-[12px] font-semibold text-foreground">{connectionLabel(t.connection_type)}</p>
                      <p className="mt-0.5 text-[10.5px] text-muted-foreground">{fmtDateTime(t.created_date)}</p>
                    </div>
                    <SourceTag kind={t.source === "demo" ? "demo" : "live"} />
                  </div>
                  <div className="mt-2 grid grid-cols-4 gap-1.5">
                    {[
                      { k: "Down", v: t.download_mbps != null ? fmtSpeed(t.download_mbps) : "—" },
                      { k: "Up", v: t.upload_mbps != null ? fmtSpeed(t.upload_mbps) : "—" },
                      { k: "Ping", v: t.ping_ms != null ? fmtMs(t.ping_ms) : "—" },
                      { k: "Score", v: t.score != null ? t.score : "—" },
                    ].map((m) => (
                      <div key={m.k} className="rounded-md border border-border/50 bg-background/30 px-1.5 py-1">
                        <p className="font-mono text-[8px] uppercase tracking-wider text-muted-foreground">{m.k}</p>
                        <p className="telemetry text-[12px] font-bold text-foreground">{m.v}</p>
                      </div>
                    ))}
                  </div>
                  <button type="button" onClick={() => setDetail(t)} className="mt-2 text-xs text-accent">View details</button>
                </div>
              ))}
            </div>

            <div className="hidden overflow-x-auto scroll-slim lg:block">
              <table className="w-full min-w-[780px] border-separate border-spacing-y-1 px-1">
                <thead>
                  <tr className="text-left">
                    <th className="mono-label px-2 pb-1"> </th>
                    {["Date & time", "Network", "Download", "Upload", "Ping", "Jitter", "Score", "Status", "Source"].map((h) => (
                      <th key={h} className="mono-label px-2 pb-1">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {current.map((t) => (
                    <tr key={t.id} className="cursor-pointer bg-secondary/25 transition-colors hover:bg-secondary/50" onClick={() => setDetail(t)}>
                      <td className="rounded-l-lg px-2 py-2">
                        <input
                          type="checkbox"
                          checked={selected.includes(t.id)}
                          onChange={(e) => {
                            e.stopPropagation();
                            toggleSelect(t.id);
                          }}
                          onClick={(e) => e.stopPropagation()}
                          className="h-3.5 w-3.5 accent-[#1677FF]"
                          aria-label="Select test for comparison"
                        />
                      </td>
                      <td className="px-2 py-2 text-[11px] text-foreground">{fmtDateTime(t.created_date)}</td>
                      <td className="px-2 py-2 text-[11px] text-muted-foreground">{connectionLabel(t.connection_type)}</td>
                      <td className="px-2 py-2 text-[11px] font-semibold text-foreground">{t.download_mbps != null ? fmtSpeed(t.download_mbps) : "—"}</td>
                      <td className="px-2 py-2 text-[11px] text-muted-foreground">{t.upload_mbps != null ? fmtSpeed(t.upload_mbps) : "—"}</td>
                      <td className="px-2 py-2 text-[11px] text-muted-foreground">{t.ping_ms != null ? fmtMs(t.ping_ms) : "—"}</td>
                      <td className="px-2 py-2 text-[11px] text-muted-foreground">{t.jitter_ms != null ? fmtMs(t.jitter_ms) : "—"}</td>
                      <td className={cn("px-2 py-2 text-[11.5px] font-bold", scoreColor(t.score))}>{t.score ?? "—"}</td>
                      <td className="px-2 py-2">
                        <span className="rounded border border-border px-1.5 py-0.5 text-[9px] font-semibold uppercase text-muted-foreground">
                          {t.status || "completed"}
                        </span>
                      </td>
                      <td className="rounded-r-lg px-2 py-2">
                        <SourceTag kind={t.source === "demo" ? "demo" : "live"} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-3 flex items-center justify-between">
              <p className="text-[10.5px] text-muted-foreground">
                Page {page + 1} of {pages} · showing {current.length} of {filtered.length}
              </p>
              <div className="flex gap-1.5">
                <Button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} size="sm" variant="outline" className="h-7 border-border/80 px-2 text-[11px]">
                  Previous
                </Button>
                <Button onClick={() => setPage((p) => Math.min(pages - 1, p + 1))} disabled={page >= pages - 1} size="sm" variant="outline" className="h-7 border-border/80 px-2 text-[11px]">
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Panel>

      <Sheet open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <SheetContent side="right" className="w-full border-border/70 bg-card p-0 sm:max-w-md">
          <SheetHeader className="border-b border-border/60 px-4 py-3.5 text-left">
            <SheetTitle className="font-display text-[15px] font-bold text-foreground">Test details</SheetTitle>
            <p className="text-[11px] text-muted-foreground">{detail ? fmtDateTime(detail.created_date) : ""}</p>
          </SheetHeader>
          {detail && <TestDetail test={detail} />}
        </SheetContent>
      </Sheet>

      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent className="border-border/70 bg-card sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-[15px] font-bold text-foreground">Compare measurements</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">Column 1 → column 2; percent change uses column 1 as the baseline. Higher latency and jitter are worse.</p>
            {["download_mbps", "upload_mbps", "ping_ms", "jitter_ms", "score"].map((key) => {
              const a = compareItems[0]?.[key];
              const b = compareItems[1]?.[key];
              const unit = key === "score" ? "/100" : key.includes("mbps") ? "Mbps" : "ms";
              const delta = typeof a === "number" && typeof b === "number" && a ? Math.round(((b - a) / a) * 1000) / 10 : null;
              return (
                <div key={key} className="grid grid-cols-4 items-center gap-2 rounded-lg border border-border/50 bg-secondary/25 px-2.5 py-2 text-[11.5px]">
                  <span className="text-muted-foreground">{key.replace("_mbps", "").replace("_ms", "").replace("_", " ")}</span>
                  <span className="text-right font-semibold text-foreground">{typeof a === "number" ? `${a} ${unit}` : "—"}</span>
                  <span className="text-right font-semibold text-foreground">{typeof b === "number" ? `${b} ${unit}` : "—"}</span>
                  <span className={cn("text-right font-mono text-[10.5px]", delta == null ? "text-muted-foreground" : (key === "ping_ms" || key === "jitter_ms" ? delta < 0 : delta > 0) ? "text-success" : "text-critical")}>
                    {delta == null ? "—" : `${delta > 0 ? "+" : ""}${delta}%`} <span className="text-muted-foreground">change</span>
                  </span>
                </div>
              );
            })}
          </div>
          <p className="text-[10.5px] text-muted-foreground">
            {compareItems[0] ? fmtDateTime(compareItems[0].created_date) : ""} → {compareItems[1] ? fmtDateTime(compareItems[1].created_date) : ""}
          </p>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TestDetail({ test }) {
  const score = computeScore({
    download: test.download_mbps,
    upload: test.upload_mbps,
    ping: test.ping_ms,
    jitter: test.jitter_ms,
  });

  return (
    <div className="scroll-slim h-[calc(100%-72px)] overflow-y-auto px-4 py-4">
      <div className="flex items-center gap-2">
        <SourceTag kind={test.source === "demo" ? "demo" : "live"} />
        <span className="text-[11px] text-muted-foreground">{connectionLabel(test.connection_type)}</span>
        <span className="ml-auto text-[10.5px] text-muted-foreground">{relativeTime(test.created_date)}</span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {[
          { label: "Download", value: test.download_mbps != null ? `${fmtSpeed(test.download_mbps)} Mbps` : "—" },
          { label: "Upload", value: test.upload_mbps != null ? `${fmtSpeed(test.upload_mbps)} Mbps` : "—" },
          { label: "Latency", value: test.ping_ms != null ? `${fmtMs(test.ping_ms)} ms` : "—" },
          { label: "Jitter", value: test.jitter_ms != null ? `${fmtMs(test.jitter_ms)} ms` : "—" },
          { label: "Score", value: test.score != null ? `${test.score}/100` : "—" },
          { label: "Quality", value: test.quality ? String(test.quality).replace(/_/g, " ") : qualityLabel(test.score) },
        ].map((m) => (
          <div key={m.label} className="rounded-lg border border-border/60 bg-secondary/30 px-2.5 py-2">
            <p className="mono-label">{m.label}</p>
            <p className="telemetry mt-0.5 text-[13px] font-bold capitalize text-foreground">{m.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-3 rounded-lg border border-border/60 bg-secondary/25 px-2.5 py-2 text-[11px]">
        <p className="mono-label">Context</p>
        <p className="mt-1 text-muted-foreground">
          {(test.isp_name || test.provider_label) ? `${test.isp_name || test.provider_label} · ` : ""}
          {test.area_label || "Area not recorded"} · {test.latency_samples ? `${test.latency_samples} latency samples` : "latency samples not recorded"}
        </p>
        <p className="mt-1 text-muted-foreground">
          Request failure rate: {test.request_failure_pct != null ? `${test.request_failure_pct}%` : "not recorded"} · Packet loss: not
          measurable in browser
        </p>
      </div>

      <div className="mt-3 rounded-lg border border-border/60 bg-secondary/25 p-3">
        <p className="mono-label mb-2">Score contribution</p>
        <ScoreBars contributions={score.contributions} />
        <p className="mt-2.5 border-t border-border/50 pt-2 text-[10px] leading-relaxed text-muted-foreground">{score.basis}</p>
      </div>
    </div>
  );
}