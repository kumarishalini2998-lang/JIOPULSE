import { serverDiagnosisView } from "./diagnosisView.js";

// Only fields persisted by /reports/generate belong in a saved report PDF.
// In particular, network type, area and browser request failures are not stored.
export function reportSnapshotPdfArgs(snapshot) {
  if (!snapshot || snapshot.source !== "real" || !snapshot.id || !snapshot.generated_at || !Number.isFinite(Date.parse(snapshot.generated_at)) || !snapshot.summary?.test_date || !snapshot.test_results || !snapshot.diagnosis?.condition) {
    throw new Error("Server report snapshot is incomplete; PDF not downloaded");
  }
  const { summary, test_results: results } = snapshot;
  return {
    test: {
      source: snapshot.source,
      download_mbps: results.download_mbps,
      upload_mbps: results.upload_mbps,
      ping_ms: results.ping_ms,
      jitter_ms: results.jitter_ms,
      packet_loss_pct: results.packet_loss_pct,
      score: summary.quality_score,
      quality_grade: summary.quality_grade,
      created_date: summary.test_date,
      isp_name: summary.isp,
    },
    diagnosis: serverDiagnosisView(snapshot.diagnosis),
    score: { score: summary.quality_score },
    generatedAt: new Date(snapshot.generated_at),
    options: {
      serverSnapshot: true,
      community: [],
      reportId: snapshot.id,
      reportTitle: snapshot.title,
      reportGeneratedAt: snapshot.generated_at,
    },
  };
}
