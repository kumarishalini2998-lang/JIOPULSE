import { strict as assert } from "node:assert";
import test from "node:test";
import { averageMetrics, buildInsights, stabilityPct, withinRange } from "./analytics.js";

const now = new Date().toISOString();
test("analytics excludes future rows and invalid metrics", () => {
  assert.deepEqual(withinRange([{ created_date: now }, { created_date: "2999-01-01" }], 24).length, 1);
  assert.equal(averageMetrics([{ download_mbps: 20 }, { download_mbps: Infinity }]).download, 20);
});
test("stability needs repeated latency samples", () => {
  assert.equal(stabilityPct([{ ping_ms: 10 }]), null);
  assert.equal(stabilityPct([{ ping_ms: 10 }, { ping_ms: 10 }]), 100);
});
test("insights do not reveal individual community areas or demo reports", () => {
  const rows = [{ created_date: now, ping_ms: 12 }, { created_date: now, ping_ms: 13 }];
  const reports = ["Private", "Demo"].map((area, i) => ({ area_label: area, source: i ? "demo" : "user", status: "approved", occurred_at: now, latitude: 1, longitude: 1 }));
  assert.ok(!buildInsights(rows, reports, 24).some((insight) => insight.title.includes("area")));
});
