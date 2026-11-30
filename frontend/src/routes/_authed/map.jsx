import { lazy, Suspense, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Crosshair, Layers, Map as MapIcon, Plus, RotateCcw, Radar } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/kit/PageHeader";
import Panel from "@/components/kit/Panel";
import SourceTag from "@/components/kit/SourceTag";
import EmptyState from "@/components/kit/EmptyState";
import AreaPanel from "@/components/map/AreaPanel";
import ReportForm from "@/components/community/ReportForm";
import { Button } from "@/components/ui/button";
import { areaStats, withinRange } from "@/lib/analytics";
import { ISSUE_CATEGORIES } from "@/lib/constants";
import { useNetworkData } from "@/lib/useNetworkData";
import { usePrefs } from "@/lib/prefs";
import { cn } from "@/lib/utils";

const NetworkMap = lazy(() => import("@/components/map/NetworkMap"));

const selectCls =
  "h-8 rounded-lg border border-border/70 bg-secondary/60 px-2 text-[11.5px] text-foreground focus:border-accent/50 focus:outline-none";

export const Route = createFileRoute("/_authed/map")({
  head: () => ({ meta: [{ title: "Network Map — JIOPULSE" }] }),
  component: MapPage,
});

function MapPage() {
  const { reports, refresh, loading, error } = useNetworkData({ reportLimit: 500 });
  const { prefs } = usePrefs();
  const [category, setCategory] = useState("all");
  const [range, setRange] = useState("720");
  const [showHeat, setShowHeat] = useState(true);
  const [showMarkers, setShowMarkers] = useState(true);
  const [selected, setSelected] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [view, setView] = useState({ center: [21.1, 78.9], zoom: 5 });

  const filtered = useMemo(() => {
    let list = withinRange(reports, Number(range), "occurred_at");
    if (category !== "all") list = list.filter((r) => r.issue_category === category);
    return list;
  }, [reports, category, range]);

  const areas = useMemo(() => areaStats(filtered), [filtered]);
  const demoCount = filtered.filter((r) => r.source === "demo").length;
  const selectedArea = areas.find((area) => area.cell === selected);
  const mappableCount = filtered.filter((r) => Number.isFinite(r.latitude) && Number.isFinite(r.longitude) && Math.abs(r.latitude) <= 90 && Math.abs(r.longitude) <= 180).length;
  const suppressedCount = mappableCount - areas.reduce((sum, area) => sum + area.count, 0);

  const locateMe = () => {
    if (!prefs.locationEnabled) {
      toast.error("Enable coarse location in Settings first");
      return;
    }
    if (!navigator.geolocation) {
      toast.error("Location is not available in this browser");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setView({
          center: [Math.round(pos.coords.latitude * 10) / 10, Math.round(pos.coords.longitude * 10) / 10],
          zoom: 10,
        });
        toast.success("Centred on your coarse area");
      },
      () => toast.error("Location permission denied"),
      { enableHighAccuracy: false, timeout: 8000 },
    );
  };

  return (
    <div>
      <PageHeader
        eyebrow="Compare"
        title="Community network map"
        subtitle="Reported connectivity experience by coarse area. Only approved or resolved reports appear; clusters require three reports in a coarse cell. Colours show reported severity, not confirmed faults."
        actions={
          <>
            <SourceTag kind="user" label={`${filtered.length - demoCount} submitted`} />
            {demoCount > 0 && <SourceTag kind="demo" label={`${demoCount} demo`} />}
            <Button onClick={() => setFormOpen(true)} size="sm" className="h-9 gap-1.5 bg-primary px-3 text-[12px] font-semibold hover:bg-primary/90">
              <Plus className="h-3.5 w-3.5" /> Submit report
            </Button>
          </>
        }
      />

      {error && <p role="alert" className="mb-2 text-xs text-warning">Community feed unavailable: {error.message}</p>}
      <div className="grid gap-2.5 xl:grid-cols-[1.9fr_1fr]">
        <section className="panel overflow-hidden">
          <div className="flex flex-wrap items-center gap-1.5 border-b border-border/50 px-3 py-2.5">
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={selectCls} aria-label="Issue category filter">
              <option value="all">All issue types</option>
              {ISSUE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <select value={range} onChange={(e) => setRange(e.target.value)} className={selectCls} aria-label="Time filter">
              <option value="24">Last 24 hours</option>
              <option value="168">Last 7 days</option>
              <option value="720">Last 30 days</option>
              <option value="2160">Last 90 days</option>
            </select>
            <div className="ml-auto flex items-center gap-1">
              <button
                type="button"
                aria-pressed={showHeat}
                onClick={() => setShowHeat((v) => !v)}
                className={cn(
                  "inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold",
                  showHeat ? "border-accent/40 bg-accent/10 text-accent" : "border-border/70 bg-secondary/60 text-muted-foreground",
                )}
              >
                <Layers className="h-3 w-3" /> Heat
              </button>
              <button
                type="button"
                aria-pressed={showMarkers}
                onClick={() => setShowMarkers((v) => !v)}
                className={cn(
                  "inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold",
                  showMarkers ? "border-accent/40 bg-accent/10 text-accent" : "border-border/70 bg-secondary/60 text-muted-foreground",
                )}
              >
                <MapIcon className="h-3 w-3" /> Reports
              </button>
              <button
                type="button"
                onClick={locateMe}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-border/70 bg-secondary/60 px-2 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
              >
                <Crosshair className="h-3 w-3" /> Locate
              </button>
              <button
                type="button"
                onClick={() => setView({ center: [21.1, 78.9], zoom: 5 })}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-border/70 bg-secondary/60 px-2 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="h-3 w-3" /> Reset
              </button>
            </div>
          </div>

          <div className="p-2.5">
            <Suspense fallback={<div className="h-[520px] animate-pulse rounded-xl bg-secondary/60" />}>
              <NetworkMap
                areas={areas}
                center={view.center}
                zoom={view.zoom}
                height={520}
                showHeat={showHeat}
                showMarkers={showMarkers}
                onSelect={(a) => setSelected(a.cell)}
                selectedArea={selected}
              />
            </Suspense>
            {!loading && suppressedCount > 0 && <p className="mt-2 px-1 text-[10.5px] text-muted-foreground">{suppressedCount} report(s) are in cells with fewer than three visible reports and are not shown on the map.</p>}
            {!loading && filtered.length > mappableCount && <p className="mt-2 px-1 text-[10.5px] text-muted-foreground">{filtered.length - mappableCount} report(s) have no mappable coarse coordinates.</p>}
            {areas.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1">
                {[
                  { color: "bg-success", label: "4+ reports, lower high-severity share" },
                  { color: "bg-primary", label: "Fewer than 4 reports, lower high-severity share" },
                  { color: "bg-warning", label: "20–39% high-severity reports" },
                  { color: "bg-critical", label: "40%+ high-severity reports" },
                ].map((l) => (
                  <span key={l.label} className="flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
                    <span className={cn("h-2 w-2 rounded-full", l.color)} />
                    {l.label}
                  </span>
                ))}
              </div>
            )}
            {!loading && !areas.length && (
              <EmptyState
                icon={Radar}
                title="No clusters match these filters"
                description="Clusters need at least three visible reports in one coarse cell. Widen the time range or clear the filters; new submissions appear only after moderation."
                className="mt-2 h-[180px]"
                action={
                  <Button onClick={() => setFormOpen(true)} size="sm" className="h-8 gap-1 bg-primary px-3 text-[11.5px] font-semibold hover:bg-primary/90">
                    <Plus className="h-3 w-3" /> Submit report
                  </Button>
                }
              />
            )}
          </div>
        </section>

        <div className="space-y-2.5">
          {selectedArea ? (
            <AreaPanel area={selectedArea} onClose={() => setSelected(null)} />
          ) : (
            <Panel title="Area intelligence" subtitle="Select a cluster on the map" icon={MapIcon}>
              <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                Tap any cluster to see its report volume, issue distribution, reported severity and the time range it
                covers.
              </p>
              <div className="mt-3 space-y-1.5">
                {areas.slice(0, 6).map((a) => (
                  <button
                    key={a.cell}
                    type="button"
                    onClick={() => {
                      setSelected(a.cell);
                      setView({ center: [a.latitude, a.longitude], zoom: 10 });
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-border/50 bg-secondary/25 px-2.5 py-2 text-left hover:border-accent/30"
                  >
                    <span className="truncate text-[11.5px] font-medium text-foreground">{a.area}</span>
                    <span className="shrink-0 font-mono text-[10px] text-muted-foreground">{a.count} rep</span>
                  </button>
                ))}
              </div>
            </Panel>
          )}

          <Panel title="Privacy on this map" subtitle="How area data is protected" icon={Radar}>
            <ul className="space-y-1.5 text-[11px] leading-relaxed text-muted-foreground">
              <li>· Coordinates are rounded to approximately 1 km by the service before storage.</li>
              <li>· Public reports do not show names or emails. Avoid putting personal details in descriptions.</li>
              <li>· Community reports do not include speed measurements.</li>
              <li>· Location is requested only when you tap Locate.</li>
              <li>· Reports describe experience, not confirmed operator faults.</li>
            </ul>
          </Panel>

          {loading && <p className="px-1 text-[11px] text-muted-foreground">Loading reports…</p>}
        </div>
      </div>

      <ReportForm open={formOpen} onOpenChange={setFormOpen} onCreated={refresh} />
    </div>
  );
}