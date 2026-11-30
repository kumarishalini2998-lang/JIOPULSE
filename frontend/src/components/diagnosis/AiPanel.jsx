import { useState } from "react";
import { Bot, Loader2, Send, Sparkles, TriangleAlert, User } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { diagnosisAPI } from "@/api/restClient";
import { cn } from "@/lib/utils";

const QUICK_PROMPTS = [
  "Why is my internet slow?",
  "Is this good enough for video calls?",
  "What should I tell customer support?",
];

export default function AiPanel({ metrics, findings = [], connectionType, historyNote, test, severity, confidence }) {
  const [busy, setBusy] = useState(false);
  const [narrative, setNarrative] = useState(null);
  const [error, setError] = useState(null);
  const [chat, setChat] = useState([]);
  const [question, setQuestion] = useState("");
  const [chatBusy, setChatBusy] = useState(false);

  const payload = {
    download: metrics.download ?? null,
    upload: metrics.upload ?? null,
    ping: metrics.ping ?? null,
    jitter: metrics.jitter ?? null,
    requestFailure: metrics.requestFailurePct ?? null,
    score: metrics.score ?? null,
  };

  const enhance = async () => {
    setBusy(true);
    setError(null);
    try {
      // Save diagnosis to backend if we have a test
      if (test?.id) {
        if (test.source !== "demo") await diagnosisAPI.create(test.id);
      }
      // Generate a simple narrative from the rule-based findings
      const headline = findings[0]?.title || "Connection analysis complete";
      const summary = findings.length
        ? `${findings.length} issue${findings.length > 1 ? "s" : ""} detected from your measurements. ${findings[0]?.explanation || "Review the findings below for details."}`
        : "All measured metrics are within comfortable ranges. No issues detected.";
      const hypotheses = findings.filter((f) => f.severity === "high").map((f) => ({
        claim: f.title,
        reasoning: f.explanation,
      }));
      const actions = findings.filter((f) => f.severity !== "none").map((f) => f.action).slice(0, 5);
      setNarrative({ headline, summary, hypotheses, actions });
    } catch {
      setError("The diagnosis could not be saved. The rule-based findings on this page are unaffected.");
    } finally {
      setBusy(false);
    }
  };

  const ask = async (text) => {
    const q = (text || question).trim();
    if (!q || chatBusy) return;
    setQuestion("");
    setChat((c) => [...c, { role: "user", text: q }]);
    setChatBusy(true);
    try {
      // Simple rule-based response based on findings
      const matchingFinding = findings.find(
        (f) => q.toLowerCase().includes(f.id.toLowerCase()) || f.title.toLowerCase().includes(q.toLowerCase().split(" ")[0])
      );
      const response = matchingFinding
        ? {
            summary: matchingFinding.explanation,
            actions: [matchingFinding.action],
            hypotheses: [{ claim: matchingFinding.title, reasoning: matchingFinding.explanation }],
          }
        : {
            summary: "Based on your measurements, " + (findings.length ? `we detected ${findings.length} issue(s). Check the findings above.` : "your connection looks healthy."),
            actions: findings.filter((f) => f.severity !== "none").map((f) => f.action).slice(0, 3),
            hypotheses: findings.filter((f) => f.severity === "high").map((f) => ({ claim: f.title, reasoning: f.explanation })),
          };
      setChat((c) => [
        ...c,
        {
          role: "assistant",
          text: response.summary,
          actions: response.actions || [],
          hypotheses: response.hypotheses || [],
        },
      ]);
    } catch {
      setChat((c) => [...c, { role: "assistant", text: "I could not process your question. Try again in a moment.", actions: [] }]);
      toast.error("Assistant unavailable");
    } finally {
      setChatBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-accent/20 bg-accent/[0.04] p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="flex items-center gap-1.5 font-display text-[12.5px] font-bold text-foreground">
              <Sparkles className="h-3.5 w-3.5 text-accent" /> Diagnosis summary
            </p>
            <p className="mt-0.5 text-[10.5px] leading-snug text-muted-foreground">
              Explains the same measurements in plain language.
            </p>
          </div>
          <Button
            onClick={enhance}
            disabled={busy}
            size="sm"
            className="h-7 shrink-0 gap-1 bg-primary px-2.5 text-[11px] font-semibold hover:bg-primary/90"
          >
            {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
            {busy ? "Saving" : narrative ? "Re-run" : "Enhance"}
          </Button>
        </div>

        {error && (
          <p className="mt-2 flex gap-1.5 rounded-lg border border-critical/25 bg-critical/[0.06] p-2 text-[10.5px] leading-snug text-muted-foreground">
            <TriangleAlert className="mt-0.5 h-3 w-3 shrink-0 text-critical" />
            {error}
          </p>
        )}

        {narrative && (
          <div className="mt-2.5 space-y-2">
            <p className="text-[12px] font-semibold text-foreground">{narrative.headline}</p>
            <p className="text-[11.5px] leading-relaxed text-muted-foreground">{narrative.summary}</p>
            {narrative.hypotheses?.length > 0 && (
              <div>
                <p className="mono-label">Possibilities (not confirmed)</p>
                <ul className="mt-1 space-y-1">
                  {narrative.hypotheses.map((h, i) => (
                    <li key={i} className="text-[11px] leading-relaxed text-muted-foreground">
                      <span className="font-semibold text-foreground">{h.claim}</span> — {h.reasoning}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {narrative.actions?.length > 0 && (
              <div>
                <p className="mono-label">Suggested next steps</p>
                <ul className="mt-1 space-y-1">
                  {narrative.actions.map((a, i) => (
                    <li key={i} className="flex gap-1.5 text-[11px] leading-relaxed text-foreground">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" />
                      {a}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="border-t border-border/50 pt-2 text-[9.5px] leading-snug text-muted-foreground">
              Generated from the measurements above using rule-based analysis.
            </p>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-border/60 bg-secondary/25 p-3.5">
        <p className="flex items-center gap-1.5 font-display text-[12.5px] font-bold text-foreground">
          <Bot className="h-3.5 w-3.5 text-accent" /> Rule-based troubleshooting guide
        </p>
        <p className="mt-0.5 text-[10.5px] leading-snug text-muted-foreground">
          Answers using your measurements only.
        </p>

        {chat.length === 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => ask(p)}
                className="rounded-full border border-border/70 bg-background/40 px-2.5 py-1 text-[10.5px] font-medium text-muted-foreground transition-colors hover:border-accent/30 hover:text-foreground"
              >
                {p}
              </button>
            ))}
          </div>
        )}

        <div className="mt-2.5 max-h-[300px] space-y-2 overflow-y-auto scroll-slim">
          {chat.map((m, i) => (
            <div key={i} className={cn("flex gap-1.5", m.role === "user" ? "justify-end" : "")}>
              {m.role === "assistant" && <Bot className="mt-0.5 h-3 w-3 shrink-0 text-accent" />}
              <div
                className={cn(
                  "rounded-lg px-2.5 py-1.5 text-[11px] leading-relaxed",
                  m.role === "user" ? "max-w-[85%] bg-primary/20 text-foreground" : "max-w-full border border-border/50 bg-background/40 text-muted-foreground",
                )}
              >
                {m.text}
                {m.actions?.length > 0 && (
                  <ul className="mt-1.5 space-y-1 border-t border-border/40 pt-1.5">
                    {m.actions.map((a, j) => (
                      <li key={j} className="flex gap-1.5 text-foreground">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" />
                        {a}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {m.role === "user" && <User className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" />}
            </div>
          ))}
          {chatBusy && <p className="text-[10.5px] text-muted-foreground">Thinking…</p>}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask();
          }}
          className="mt-2.5 flex gap-1.5"
        >
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about your connection…"
            maxLength={400}
            className="h-9 min-w-0 flex-1 rounded-lg border border-border/70 bg-background/40 px-2.5 text-[11.5px] text-foreground placeholder:text-muted-foreground/70 focus:border-accent/50 focus:outline-none"
          />
          <Button type="submit" disabled={chatBusy || !question.trim()} size="icon" className="h-9 w-9 shrink-0 bg-primary hover:bg-primary/90">
            <Send className="h-3.5 w-3.5" />
          </Button>
        </form>
      </div>
    </div>
  );
}
