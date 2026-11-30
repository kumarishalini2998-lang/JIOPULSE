import { strict as assert } from "node:assert";
import test from "node:test";
import { publicReportIssues, publicReportStatuses, reportCounts, visibleUnresolvedCount } from "./reportFilters.js";

test("public filters represent backend issue types and both backend/demo statuses", () => {
  assert.deepEqual(["approved", "resolved", "open", "reviewing"], publicReportStatuses.map((s) => s.value));
  for (const issue of ["no_connection", "poor_upload", "frequent_disconnects"]) {
    assert.ok(publicReportIssues.some((item) => item.value === issue));
  }
});

test("counters do not call approved reports open or conflate simulated records", () => {
  const rows = [
    { source: "user", status: "approved" }, { source: "user", status: "resolved" },
    { source: "demo", status: "open" }, { source: "demo", status: "reviewing" },
    { source: "demo", status: "resolved" },
  ];
  assert.deepEqual(reportCounts(rows), { total: 5, approved: 1, resolved: 2, demo: 3 });
  assert.equal(visibleUnresolvedCount(rows), 3);
});
