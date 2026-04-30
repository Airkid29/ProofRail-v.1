import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import { TasksAPI } from "../../../src/utils/api";

const DECISION_COLORS = {
  validated: { color: "#10b981", bg: "rgba(16,185,129,0.1)", label: "✅ Validated" },
  needs_revision: { color: "#f59e0b", bg: "rgba(245,158,11,0.1)", label: "⚠️ Needs Revision" },
  rejected: { color: "#ef4444", bg: "rgba(239,68,68,0.1)", label: "❌ Rejected" },
};

export default function AIVerification() {
  const router = useRouter();
  const { id } = router.query;
  const [task, setTask] = useState(null);
  const [submission, setSubmission] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!id) return;

    async function fetch() {
      try {
        const res = await TasksAPI.get(id);
        setTask(res.data);

        // Get latest submission with AI results
        if (res.data.submissions && res.data.submissions.length > 0) {
          const latest = res.data.submissions[0];
          setSubmission(latest);
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetch();
  }, [id]);

  if (loading) {
    return (
      <main style={{ maxWidth: 900, margin: "0 auto", padding: "48px 24px" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="shimmer"
              style={{ height: 150, borderRadius: 12 }}
            />
          ))}
        </div>
      </main>
    );
  }

  if (!task || !submission) {
    return (
      <main style={{ maxWidth: 900, margin: "0 auto", padding: "48px 24px" }}>
        <div className="card" style={{ padding: 60, textAlign: "center" }}>
          <h2 style={{ color: "var(--text)", marginBottom: 16 }}>
            Aucune vérification disponible
          </h2>
          <p style={{ color: "var(--text-muted)", marginBottom: 20 }}>
            Cette tâche n'a pas encore de soumission.
          </p>
          <Link href={`/tasks/${id}`}>
            <button className="btn-primary">Retour à la tâche</button>
          </Link>
        </div>
      </main>
    );
  }

  const decision = DECISION_COLORS[submission.ai_decision] || DECISION_COLORS.needs_revision;
  const scorePercent = submission.ai_score || 0;

  return (
    <main style={{ maxWidth: 900, margin: "0 auto", padding: "48px 24px" }}>
      {/* Header */}
      <div style={{ marginBottom: 32 }}>
        <Link href={`/tasks/${id}`}>
          <span style={{ color: "var(--teal)", cursor: "pointer", fontSize: 13 }}>
            ← Back to task
          </span>
        </Link>
        <h1
          style={{
            fontFamily: "var(--sans)",
            fontWeight: 800,
            fontSize: 36,
            color: "var(--text)",
            marginTop: 12,
            marginBottom: 8,
          }}
        >
          AI Verification Result
        </h1>
        <p style={{ color: "var(--text-muted)", fontSize: 14 }}>
          Submitted at {new Date(submission.submitted_at * 1000).toLocaleString()}
        </p>
      </div>

      {/* Decision Card */}
      <div
        className="card"
        style={{
          padding: 32,
          background: decision.bg,
          borderLeft: `4px solid ${decision.color}`,
          marginBottom: 32,
        }}
      >
        <div style={{ displays: "flex", alignItems: "center", gap: 16, marginBottom: 20 }}>
          <div style={{ flex: 1 }}>
            <h2 style={{ color: "var(--text)", fontSize: 24, marginBottom: 8 }}>
              {decision.label}
            </h2>
            <p style={{ color: "var(--text-muted)", fontSize: 14 }}>
              {submission.ai_explanation || "No explanation provided."}
            </p>
          </div>
        </div>

        {/* Score Bar */}
        <div style={{ marginTop: 24 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
            <span style={{ fontFamily: "var(--mono)", fontSize: 12, color: "var(--text-muted)" }}>
              AI Score
            </span>
            <span
              style={{
                fontFamily: "var(--mono)",
                fontSize: 14,
                fontWeight: 700,
                color: decision.color,
              }}
            >
              {scorePercent}/100
            </span>
          </div>
          <div
            style={{
              width: "100%",
              height: 8,
              background: "var(--border)",
              borderRadius: 4,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                height: "100%",
                width: `${scorePercent}%`,
                background: decision.color,
                transition: "width 0.3s ease",
              }}
            />
          </div>
        </div>
      </div>

      {/* Submissions History */}
      <div className="card" style={{ padding: 32, marginBottom: 32 }}>
        <h3 style={{ color: "var(--text)", fontWeight: 700, marginBottom: 16 }}>
          Submission Content
        </h3>
        <div
          style={{
            background: "var(--bg-secondary)",
            padding: 16,
            borderRadius: 8,
            fontFamily: "var(--mono)",
            fontSize: 13,
            color: "var(--text-muted)",
            maxHeight: 300,
            overflow: "auto",
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
          }}
        >
          {submission.content}
        </div>
      </div>

      {/* Criteria Check Results */}
      {submission.ai_criteria_check && submission.ai_criteria_check.length > 0 && (
        <div className="card" style={{ padding: 32, marginBottom: 32 }}>
          <h3 style={{ color: "var(--text)", fontWeight: 700, marginBottom: 16 }}>
            Criteria Evaluation
          </h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {JSON.parse(submission.ai_criteria_check || "[]").map((criterion, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 12,
                  padding: 12,
                  background: criterion.met ? "rgba(16,185,129,0.05)" : "rgba(239,68,68,0.05)",
                  borderRadius: 6,
                  borderLeft: `3px solid ${criterion.met ? "#10b981" : "#ef4444"}`,
                }}
              >
                <span style={{ fontSize: 18, marginTop: 2 }}>
                  {criterion.met ? "✅" : "❌"}
                </span>
                <div style={{ flex: 1 }}>
                  <p style={{ color: "var(--text)", fontWeight: 600, marginBottom: 4 }}>
                    {criterion.criterion}
                  </p>
                  <p style={{ color: "var(--text-muted)", fontSize: 13 }}>
                    {criterion.note}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Suggestions */}
      {submission.ai_suggestions && (
        <div className="card" style={{ padding: 32 }}>
          <h3 style={{ color: "var(--text)", fontWeight: 700, marginBottom: 16 }}>
            💡 Suggestions for Improvement
          </h3>
          <div
            style={{
              background: "rgba(59,130,246,0.05)",
              padding: 16,
              borderRadius: 8,
              color: "var(--text-muted)",
              lineHeight: 1.6,
              fontSize: 14,
            }}
          >
            {submission.ai_suggestions}
          </div>
        </div>
      )}

      {/* Actions */}
      <div
        style={{
          marginTop: 32,
          display: "flex",
          gap: 12,
          justifyContent: "center",
        }}
      >
        {submission.ai_decision === "needs_revision" && (
          <Link href={`/tasks/${id}`}>
            <button className="btn-primary">Submit Again</button>
          </Link>
        )}
        {submission.ai_decision === "validated" && (
          <button className="btn-primary" disabled>
            ✅ Approved
          </button>
        )}
        <Link href={`/tasks/${id}`}>
          <button className="btn-ghost">View Task</button>
        </Link>
      </div>
    </main>
  );
}
