import { lazy, Suspense, useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, MapPin, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import SourceTag from "@/components/kit/SourceTag";
import EmptyState from "@/components/kit/EmptyState";
import { areaStats } from "@/lib/analytics";
import { issueLabel } from "@/lib/constants";
import { relativeTime } from "@/lib/format";

const NetworkMap = lazy(() => import("@/components/map/NetworkMap"));

export default function CommunityStrip({ reports = [] }) {
  const areas = useMemo(() => areaStats(reports).slice(0, 14), [reports]);
  const recent = reports.slice(0, 5);
  const demoCount = reports.filter((r) => r.source === "demo").length;

  return (
    <div className="grid gap-2.5 lg:grid-cols-2">
      <div className="panel overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-[13.5px] font-bold text-foreground">
              <MapPin className="h-3.5 w-3.5 text-accent" />
              Geographic snapshot
            </h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">Coarse area clusters of reported experience</p>
          </div>
          <Link to="/map" className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-accent hover:underline">
            Open map <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
        {areas.length ? (
          <div className="px-3 pb-3">
            <Suspense fallback={<div className="h-[210px] animate-pulse rounded-xl bg-secondary/60" />}>
              <NetworkMap areas={areas} height={210} zoom={4} interactive={false} />
            </Suspense>
          </div>
        ) : (
          <div className="px-3 pb-3">
            <EmptyState
              icon={MapPin}
              title="No area reports yet"
              description="Community reports appear here once people submit them."
              className="h-[210px]"
            />
          </div>
        )}
      </div>

      <div className="panel flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <div>
            <h2 className="font-display text-[13.5px] font-bold text-foreground">Recent community issues</h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {reports.length} report{reports.length === 1 ? "" : "s"} available
              {demoCount > 0 && ` · ${demoCount} simulated`}
            </p>
          </div>
          <Button asChild size="sm" variant="outline" className="h-7 gap-1 border-border/80 bg-white/[0.02] px-2 text-[11px] font-semibold hover:bg-white/5">
            <Link to="/community">
              <Plus className="h-3 w-3" /> Report
            </Link>
          </Button>
        </div>
        <ul className="flex-1 divide-y divide-border/40">
          {recent.length === 0 && (
            <li className="px-4 py-6 text-center text-[12px] text-muted-foreground">No reports submitted yet.</li>
          )}
          {recent.map((r) => (
            <li key={r.id} className="flex items-start gap-2.5 px-4 py-2.5">
              <span
                className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${
                  r.severity === "high" ? "bg-critical" : r.severity === "moderate" ? "bg-warning" : "bg-success"
                }`}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-semibold text-foreground">{issueLabel(r.issue_category)}</p>
                <p className="truncate text-[10.5px] text-muted-foreground">
                  {r.area_label || "Area withheld"} · {relativeTime(r.created_date)}
                </p>
              </div>
              <SourceTag kind={r.source === "demo" ? "demo" : "user"} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}