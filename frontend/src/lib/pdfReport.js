import { jsPDF } from "jspdf";
import { fmtDateTime, fmtMs, fmtSpeed } from "@/lib/format";
import { connectionLabel } from "@/lib/constants";
import { qualityLabel } from "@/lib/score";

const MARGIN = 14;
const WIDTH = 210;
const CONTENT_WIDTH = WIDTH - MARGIN * 2;

const DARK = [8, 15, 30];
const INK = [22, 32, 48];
const MUTED = [110, 122, 140];
const ACCENT = [22, 119, 255];
const CYAN = [20, 180, 210];

export function buildDiagnosticPdf({ test, diagnosis, score, options, generatedAt = new Date() }) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  let y = 0;

  const header = () => {
    doc.setFillColor(...DARK);
    doc.rect(0, 0, WIDTH, 34, "F");
    doc.setFillColor(...CYAN);
    doc.rect(0, 34, WIDTH, 1.2, "F");
    doc.setTextColor(243, 247, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(19);
    doc.text("JIOPULSE", MARGIN, 15);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(147, 164, 189);
    doc.text("Network Experience Report", MARGIN, 21.5);
    if (test.source === "demo") doc.text("SIMULATED DEMO DATA", MARGIN, 29);
    else if (options?.serverSnapshot) doc.text("STORED SERVER SNAPSHOT", MARGIN, 29);
    doc.setFontSize(8);
    doc.text(`Generated ${fmtDateTime(generatedAt.toISOString())}`, WIDTH - MARGIN, 15, { align: "right" });
    doc.text("Independent prototype — not affiliated with Jio", WIDTH - MARGIN, 21.5, { align: "right" });
    y = 44;
  };

  const ensure = (needed) => {
    if (y + needed > 280) {
      doc.addPage();
      header();
    }
  };

  const sectionTitle = (title) => {
    ensure(14);
    doc.setTextColor(...INK);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(title.toUpperCase(), MARGIN, y);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(MARGIN, y + 1.6, WIDTH - MARGIN, y + 1.6);
    y += 7;
  };

  const paragraph = (text, size = 9, color = MUTED) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text, CONTENT_WIDTH);
    lines.forEach((line) => {
      ensure(6);
      doc.text(line, MARGIN, y);
      y += size * 0.52 + 1.2;
    });
  };

  const bullet = (text, size = 9) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(size);
    doc.setTextColor(...MUTED);
    const lines = doc.splitTextToSize(text, CONTENT_WIDTH - 6);
    lines.forEach((line, i) => {
      ensure(6);
      if (i === 0) {
        doc.setFillColor(...ACCENT);
        doc.circle(MARGIN + 1.2, y - 1.1, 0.7, "F");
      }
      doc.text(line, MARGIN + 4, y);
      y += size * 0.52 + 1.2;
    });
  };

  header();

  if (options?.serverSnapshot) {
    sectionTitle("Saved report");
    paragraph(`Title: ${options.reportTitle || "not recorded"}`, 8.5, INK);
    paragraph(`Report ID: ${options.reportId || "not recorded"} · Saved: ${fmtDateTime(options.reportGeneratedAt)}`, 8.5);
    paragraph(`ISP: ${test?.isp_name || "not recorded"} · Network type and area: not stored in report`, 8.5);
    y += 4;
  }

  // Score block
  doc.setFillColor(244, 247, 251);
  doc.roundedRect(MARGIN, y, CONTENT_WIDTH, 26, 2, 2, "F");
  doc.setTextColor(...INK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(26);
  const displayScore = score?.score ?? test?.score ?? null;
  doc.text(displayScore != null ? `${displayScore}` : "—", MARGIN + 6, y + 15);
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text("/ 100", MARGIN + 6 + (displayScore != null ? doc.getTextWidth(`${displayScore}`) + 1.5 : 6), y + 15);
  doc.setFontSize(9);
  doc.setTextColor(...INK);
  doc.text(`${options?.serverSnapshot ? "Stored quality score" : "Network Experience Score"} · ${options?.serverSnapshot ? (test?.quality_grade || "ungraded") : qualityLabel(displayScore)}`, MARGIN + 6, y + 21);

  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text(options?.serverSnapshot ? "Network: not stored" : `Network: ${connectionLabel(test?.connection_type)}`, WIDTH - MARGIN - 6, y + 9, { align: "right" });
  doc.text(`Measured: ${test ? fmtDateTime(test.created_date) : "—"}`, WIDTH - MARGIN - 6, y + 14, { align: "right" });
  doc.text(`Area: ${options?.serverSnapshot ? "not stored" : (test?.area_label || "not recorded")}`, WIDTH - MARGIN - 6, y + 19, { align: "right" });
  y += 34;

  // Metrics
  sectionTitle("Measured metrics");
  const rows = [
    ["Download", test?.download_mbps != null ? `${fmtSpeed(test.download_mbps)} Mbps` : "not measured"],
    ["Upload", test?.upload_mbps != null ? `${fmtSpeed(test.upload_mbps)} Mbps` : "not measured"],
    ["Latency", test?.ping_ms != null ? `${fmtMs(test.ping_ms)} ms` : "not measured"],
    ["Jitter", test?.jitter_ms != null ? `${fmtMs(test.jitter_ms)} ms` : "not measured"],
    ["Request failure rate", test?.request_failure_pct != null ? `${test.request_failure_pct}%` : "not recorded"],
    ["Packet loss", options?.serverSnapshot && test?.packet_loss_pct != null ? `${test.packet_loss_pct}% (server record)` : "not measured in browser"],
  ];
  rows.forEach(([label, value], i) => {
    ensure(8);
    if (i % 2 === 0) {
      doc.setFillColor(249, 250, 252);
      doc.rect(MARGIN, y - 4.5, CONTENT_WIDTH, 7.5, "F");
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...MUTED);
    doc.text(label, MARGIN + 3, y);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...INK);
    doc.text(value, WIDTH - MARGIN - 3, y, { align: "right" });
    y += 7.5;
  });
  y += 5;

  // The server report snapshot uses condition/evidence/explanations, not browser findings.
  if (diagnosis?.condition) {
    sectionTitle("Server diagnosis");
    paragraph(`Condition: ${String(diagnosis.condition).replace(/_/g, " ")} · Severity: ${diagnosis.severity || "unknown"} · Confidence: ${diagnosis.confidence ?? "unknown"}`, 9, INK);
    Object.entries(diagnosis.explanations || {}).forEach(([key, value]) => {
      if (typeof value === "string") bullet(`${key.replace(/_/g, " ")}: ${value}`, 8.5);
    });
    if (Object.keys(diagnosis.evidence || {}).length) {
      sectionTitle("Measured evidence");
      Object.entries(diagnosis.evidence).forEach(([key, detail]) => {
        const value = detail && typeof detail === "object" ? Object.entries(detail).map(([k, v]) => `${k}: ${v}`).join(", ") : String(detail);
        bullet(`${key.replace(/_/g, " ")}: ${value}`, 8.5);
      });
    }
    if (diagnosis.recommendations?.length) {
      sectionTitle("Recommended actions");
      diagnosis.recommendations.forEach((recommendation) => bullet(String(recommendation)));
    }
  } else if (diagnosis) {
    // Demo-only local diagnosis.
    sectionTitle("Diagnosis");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(...INK);
    doc.splitTextToSize(diagnosis.headline || "No headline", CONTENT_WIDTH).forEach((line) => {
      ensure(7);
      doc.text(line, MARGIN, y);
      y += 5.5;
    });
    y += 1;
    paragraph(diagnosis.summary || "", 9);
    paragraph(`Severity: ${diagnosis.severity} · Evidence strength: ${diagnosis.confidence} · Metrics used: ${diagnosis.measuredCount}`, 8.5);
    y += 3;

    if (diagnosis.findings?.length) {
      sectionTitle("Evidence");
      diagnosis.findings.forEach((f) => {
        ensure(14);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.setTextColor(...INK);
        doc.text(`• ${f.title} (${f.severity})`, MARGIN, y);
        y += 5;
        paragraph(f.evidence.join(" · "), 8.5);
        y += 1;
      });
      y += 2;
    }

    if (diagnosis.hypotheses?.length) {
      sectionTitle("Unconfirmed possibilities");
      paragraph("These are hypotheses only. JIOPULSE has no visibility of operator infrastructure.", 8.5);
      diagnosis.hypotheses.forEach((h) => bullet(`${h.claim} — ${h.reasoning}`, 8.5));
      y += 3;
    }

    if (diagnosis.recommendations?.length) {
      sectionTitle("Recommended actions");
      diagnosis.recommendations.forEach((r) => bullet(r));
      y += 3;
    }
  }

  if (options?.community && options.community.length) {
    sectionTitle("Community context");
    options.community.forEach((c) => bullet(`${c.area}: ${c.count} report(s), most common issue: ${c.mostCommon.replace(/_/g, " ")}`));
    y += 3;
  }

  // Footer on every page
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(MARGIN, 285, WIDTH - MARGIN, 285);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(
      "Browser-to-server measurement. Indicator of user experience, not an operator line-rate certification.",
      MARGIN,
      290,
    );
    doc.text(`Page ${p} of ${pages}`, WIDTH - MARGIN, 290, { align: "right" });
  }

  return doc;
}

export function downloadDiagnosticPdf(args) {
  const doc = buildDiagnosticPdf(args);
  doc.save(`jiopulse-report-${Date.now()}.pdf`);
}