import { ISSUE_CATEGORIES, REPORT_STATUSES } from "./constants.js";

export const publicReportStatuses = REPORT_STATUSES;
export const publicReportIssues = ISSUE_CATEGORIES;

export function reportCounts(reports) {
  return {
    total: reports.length,
    approved: reports.filter((r) => r.status === "approved" && r.source !== "demo").length,
    resolved: reports.filter((r) => r.status === "resolved").length,
    demo: reports.filter((r) => r.source === "demo").length,
  };
}

export function visibleUnresolvedCount(reports) {
  return reports.filter((r) => r.status === "approved" || (r.source === "demo" && ["open", "reviewing"].includes(r.status))).length;
}
