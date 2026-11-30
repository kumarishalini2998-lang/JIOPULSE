import { strict as assert } from "node:assert";
import test from "node:test";
import { reportSnapshotPdfArgs } from "./reportSnapshot.js";

const snapshot = {
  id: "report-1", title: "First report", source: "real", generated_at: "2026-01-03T10:00:00Z",
  summary: { test_date: "2026-01-02T10:00:00Z", quality_score: 72, quality_grade: "good", isp: "Example ISP" },
  test_results: { download_mbps: 50, upload_mbps: 12, ping_ms: 25, jitter_ms: 4, packet_loss_pct: null },
  diagnosis: { condition: "high_latency", recommendations: ["Retest"] },
};

test("saved snapshot maps only persisted facts and no community by default", () => {
  const args = reportSnapshotPdfArgs(snapshot);
  assert.equal(args.test.created_date, snapshot.summary.test_date);
  assert.equal(args.test.connection_type, undefined);
  assert.equal(args.test.request_failure_pct, undefined);
  assert.equal(args.test.isp_name, "Example ISP");
  assert.equal(args.diagnosis.condition, "high latency");
  assert.equal(args.options.reportGeneratedAt, snapshot.generated_at);
  assert.equal(args.generatedAt.toISOString(), snapshot.generated_at.replace("Z", ".000Z"));
  assert.deepEqual(args.options.community, []);
  assert.equal(args.options.serverSnapshot, true);
});

test("incomplete saved snapshots reject export rather than fill missing data", () => {
  assert.throws(() => reportSnapshotPdfArgs({ ...snapshot, diagnosis: null }), /incomplete/);
  assert.throws(() => reportSnapshotPdfArgs({ ...snapshot, source: "demo" }), /incomplete/);
  assert.throws(() => reportSnapshotPdfArgs({ ...snapshot, summary: {} }), /incomplete/);
  assert.deepEqual(reportSnapshotPdfArgs(snapshot, { community: [{ area: "A" }] }).options.community, []);
  assert.throws(() => reportSnapshotPdfArgs({ ...snapshot, generated_at: "invalid" }), /incomplete/);
});
