// The server's diagnosis is authoritative for stored tests. Local rules are used
// only for clearly labelled simulated examples and supplementary breakdowns.
export function serverDiagnosisView(record) {
  if (!record) return null;
  const explanation = record.explanations;
  return {
    condition: String(record.condition || "undetermined").replace(/_/g, " "),
    allConditions: Array.isArray(record.all_conditions) ? record.all_conditions.map((condition) => String(condition).replace(/_/g, " ")) : [],
    severity: record.severity || "unknown",
    confidence: record.confidence,
    evidence: record.evidence && typeof record.evidence === "object" ? record.evidence : {},
    explanation: typeof explanation === "string" ? explanation : JSON.stringify(explanation || {}),
    explanations: explanation && typeof explanation === "object" && !Array.isArray(explanation) ? explanation : {},
    recommendations: Array.isArray(record.recommendations) ? record.recommendations : [],
  };
}
