import { strict as assert } from "node:assert";
import test from "node:test";
import { areaStats } from "./analytics.js";

const report = (latitude, longitude, issue_category = "slow_internet") => ({
  latitude, longitude, issue_category, severity: "low", area_label: "Same name",
  created_date: "2026-11-29T00:00:00Z", source: "user",
});

test("map suppresses small cells independently, even for a shared area label", () => {
  const rows = [report(19.08, 72.88), report(19.08, 72.88, "high_latency"),
    report(19.08, 72.88, "other"), report(19.09, 72.88), report(19.09, 72.88),
    report(NaN, 72.88)];
  const areas = areaStats(rows);
  assert.equal(areas.length, 1);
  assert.equal(areas[0].cell, "19.08_72.88");
  assert.equal(areas[0].count, 3);
  assert.deepEqual(areas[0].counts, { slow_internet: 1, high_latency: 1, other: 1 });
  assert.equal(areaStats(rows.filter((row) => row.issue_category === "slow_internet")).length, 0);
});
