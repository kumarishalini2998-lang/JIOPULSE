import { strict as assert } from "node:assert";
import test from "node:test";
import { serverDiagnosisView } from "./diagnosisView.js";

test("server diagnosis maps real response without inventing evidence", () => {
  assert.equal(serverDiagnosisView(null), null);
  const result = serverDiagnosisView({ condition: "high_latency", all_conditions: ["high_latency", "high_jitter"], severity: "high", confidence: 0.8, evidence: { ping_ms: 180 }, explanations: { reason: "latency" }, recommendations: ["Retest"] });
  assert.equal(result.condition, "high latency");
  assert.deepEqual(result.allConditions, ["high latency", "high jitter"]);
  assert.deepEqual(result.evidence, { ping_ms: 180 });
  assert.deepEqual(result.explanations, { reason: "latency" });
  assert.deepEqual(result.recommendations, ["Retest"]);
  assert.equal(serverDiagnosisView({}).recommendations.length, 0);
});
