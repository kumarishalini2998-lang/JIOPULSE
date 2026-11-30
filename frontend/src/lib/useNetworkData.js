import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { networkTestsAPI, communityAPI } from "@/api/restClient";
import { DEMO_REPORTS, DEMO_TESTS } from "@/lib/demoData";
import { usePrefs } from "@/lib/prefs";

/**
 * Single data entry point for every screen: the signed-in user's real tests,
 * the community reports everyone can read, and (optionally) the clearly
 * labelled simulated dataset.
 */
export function useNetworkData({ testLimit = 100, reportLimit = 400 } = {}) {
  const { prefs } = usePrefs();
  const [real, setReal] = useState({ tests: [], reports: [], loading: true, error: null });
  const generation = useRef(0);
  useEffect(() => () => { generation.current += 1; }, []);

  const load = useCallback(async () => {
    const id = ++generation.current;
    setReal((s) => ({ ...s, loading: true, error: null }));
    const [testsResult, reportsResult] = await Promise.allSettled([
      networkTestsAPI.list(testLimit),
      communityAPI.list(reportLimit, prefs.includeDemo),
    ]);
    if (id !== generation.current) return;
    const tests = testsResult.status === "fulfilled" ? testsResult.value : [];
    const reports = reportsResult.status === "fulfilled" ? reportsResult.value : [];
    const errors = [testsResult, reportsResult].filter((r) => r.status === "rejected").map((r) => r.reason);
    setReal({
      tests: Array.isArray(tests) ? tests : [],
      reports: Array.isArray(reports) ? reports : [],
      loading: false,
      error: errors.length ? new Error(errors.map((e) => e?.message || "Data request failed").join("; ")) : null,
    });
  }, [testLimit, reportLimit, prefs.includeDemo]);

  useEffect(() => {
    load();
  }, [load]);

  // Normalize backend field names to frontend expectations.
  const realTests = useMemo(
    () =>
      real.tests.filter((t) => t.source !== "demo" || prefs.includeDemo).map((t) => ({
        ...t,
        source: t.source === "demo" ? "demo" : "live",
        created_date: t.created_date || t.timestamp, // backend uses `timestamp`, demo uses `created_date`
        area_label: t.area_label || t.server_region || "", // backend uses `server_region`
        latitude: t.latitude,
        longitude: t.longitude,
        status: t.status || "completed",
        score: t.score ?? t.quality_score,
        quality: t.quality ?? t.quality_grade,
        latency_samples: t.latency_samples ?? 0,
        request_failure_pct: t.request_failure_pct ?? null,
        // Map backend quality_grade (A/B/C/D/F) to frontend quality enum
        quality_enum: t.quality_grade ? t.quality_grade.toLowerCase() : null,
      })),
    [real.tests, prefs.includeDemo]
  );
  const realReports = useMemo(
    () =>
      real.reports.map((r) => {
        // Map backend status enum values to frontend expectations
        const statusMap = {
          pending: "pending",
          approved: "approved",
          resolved: "resolved",
          rejected: "rejected",
        };
        // Map backend issue_type to frontend issue_category
        const issueMap = {
          slow_internet: "slow_internet",
          high_latency: "high_latency",
          no_connection: "no_connection",
          poor_upload: "poor_upload",
          frequent_disconnects: "frequent_disconnects",
          unstable_network: "unstable_network",
          poor_indoor: "poor_indoor",
          location_issue: "location_issue",
          other: "other",
        };
        // Map backend severity to frontend severity
        const severityMap = {
          low: "low",
          medium: "moderate",
          high: "high",
        };
        return {
          ...r,
          source: r.is_demo ? "demo" : "user",
          created_date: r.created_date || r.created_at, // backend uses `created_at`
          occurred_at: r.occurred_at || r.created_at,
          area_label: r.area_label || (Number.isFinite(r.latitude) && Number.isFinite(r.longitude) ? `${Number(r.latitude).toFixed(2)}, ${Number(r.longitude).toFixed(2)}` : ""),
          issue_category: issueMap[r.issue_category || r.issue_type] || "other",
          severity: severityMap[r.severity] || r.severity || "moderate",
          status: statusMap[r.status] || r.status || "unknown",
          connection_type: r.connection_type || null,
          measured_download: null,
          measured_ping: null,
          latitude: r.latitude,
          longitude: r.longitude,
        };
      }),
    [real.reports]
  );

  const tests = useMemo(() => {
    const demo = prefs.includeDemo && !realTests.some((t) => t.source === "demo") ? DEMO_TESTS : [];
    return [...realTests, ...demo].sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
  }, [realTests, prefs.includeDemo]);

  const reports = useMemo(() => {
    const demo = prefs.includeDemo && !realReports.some((r) => r.source === "demo") ? DEMO_REPORTS : [];
    return [...realReports, ...demo].sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
  }, [realReports, prefs.includeDemo]);

  return {
    tests,
    reports,
    realTests,
    realReports,
    latest: tests.find((t) => t.source !== "demo") || (prefs.includeDemo ? tests.find((t) => t.source === "demo") || null : null),
    hasReal: realTests.some((t) => t.source !== "demo"),
    includeDemo: prefs.includeDemo,
    loading: real.loading,
    error: real.error,
    refresh: load,
  };
}
