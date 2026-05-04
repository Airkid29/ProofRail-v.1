import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import { useContract } from "../../../src/hooks/useContract";
import { TasksAPI } from "../../../src/utils/api";

const SUBMIT_STEPS = {
  idle: { label: null, progress: 0 },
  prepare: { label: "Préparation…", progress: 15 },
  chain: { label: "Signature on-chain (MetaMask)…", progress: 45 },
  upload: { label: "Envoi au serveur…", progress: 70 },
  waitAi: { label: "Enregistré — analyse IA en cours…", progress: 88 },
  done: { label: "✅ Soumission complétée !", progress: 100 },
};

export default function SubmissionPage() {
  const router = useRouter();
  const { id } = router.query;
  const { account, connect } = useContract();

  const [task, setTask] = useState(null);
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitStep, setSubmitStep] = useState("idle");
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(true);

  // Load task
  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const r = await TasksAPI.get(id);
        setTask(r.data);
      } catch {
        setTask(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!account) {
      await connect();
      return;
    }
    if (!content.trim()) return;

    setSubmitting(true);
    setError(null);
    setSubmitStep("prepare");

    try {
      setSubmitStep("upload");
      await TasksAPI.submit(id, { contributor_address: account, content: content.trim() });
      setContent("");
      setSubmitStep("waitAi");
      setSuccess(true);
      setTimeout(() => {
        setSubmitStep("done");
        setTimeout(() => router.push(`/tasks/${id}`), 1500);
      }, 1000);
    } catch (err) {
      setError(err.message || "Erreur de soumission");
      setSubmitStep("idle");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !task) {
    return (
      <main style={{ maxWidth: 900, margin: "0 auto", padding: "60px 24px" }}>
        <div className="shimmer" style={{ height: 300, borderRadius: 12 }} />
      </main>
    );
  }

  const submitStepInfo = SUBMIT_STEPS[submitStep] || SUBMIT_STEPS.idle;

  return (
    <main style={{ maxWidth: 900, margin: "0 auto", padding: "40px 24px" }}>
      {/* Header */}
      <div style={{ marginBottom: 40 }}>
        <Link href={`/tasks/${id}`}>
          <span style={{ color: "var(--teal)", cursor: "pointer", fontSize: 13 }}>
            ← Retour à la tâche
          </span>
        </Link>
        <h1 style={{ fontFamily: "var(--sans)", fontWeight: 800, fontSize: 32, color: "var(--text)", marginTop: 12, marginBottom: 8 }}>
          Soumettre votre livrable
        </h1>
        <p style={{ color: "var(--text-muted)", fontSize: 14, lineHeight: 1.6 }}>
          Complétez votre travail et soumettez-le. L'IA analysera automatiquement si vous avez rempli tous les critères d'acceptation.
        </p>
      </div>

      {/* Task Info */}
      <div className="card" style={{ padding: "24px", marginBottom: 32, borderColor: "var(--teal-dim)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: 16 }}>
          <div>
            <h2 style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 18, color: "var(--text)", marginBottom: 8 }}>
              {task.title}
            </h2>
            <p style={{ color: "var(--text-muted)", fontSize: 13, marginBottom: 12 }}>
              {task.description}
            </p>
            <div style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)" }}>
              Récompense: <strong style={{ color: "var(--teal)" }}>{task.reward_wei ? (task.reward_wei / 1e18).toFixed(4) : "?"} ETH</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Criteria */}
      <div className="card" style={{ padding: "24px", marginBottom: 32 }}>
        <h3 style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 15, color: "var(--teal)", marginBottom: 16, textTransform: "uppercase", letterSpacing: ".08em" }}>
          📋 Critères d'acceptation (l'IA les vérifiera)
        </h3>
        <pre style={{ fontSize: 13, color: "var(--text)", lineHeight: 1.8, whiteSpace: "pre-wrap", fontFamily: "var(--mono)", background: "var(--bg)", padding: 12, borderRadius: 6, border: "1px solid var(--border)" }}>
          {task.criteria}
        </pre>
      </div>

      {/* How AI Works */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 16, marginBottom: 32 }}>
        <div className="card" style={{ padding: "20px" }}>
          <div style={{ fontSize: 24, marginBottom: 8 }}>🔍</div>
          <h4 style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14, color: "var(--text)", marginBottom: 8 }}>
            Analyse
          </h4>
          <p style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.6 }}>
            L'IA compare votre soumission avec chaque critère.
          </p>
        </div>

        <div className="card" style={{ padding: "20px" }}>
          <div style={{ fontSize: 24, marginBottom: 8 }}>📊</div>
          <h4 style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14, color: "var(--text)", marginBottom: 8 }}>
            Score (0-100)
          </h4>
          <p style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.6 }}>
            Chaque critère est noté. Total = votre score final.
          </p>
        </div>

        <div className="card" style={{ padding: "20px" }}>
          <div style={{ fontSize: 24, marginBottom: 8 }}>⚡</div>
          <h4 style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14, color: "var(--text)", marginBottom: 8 }}>
            Décision automatique
          </h4>
          <p style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.6 }}>
            Score ≥75 = Validé & payé. 50-74 = Révision. &lt;50 = Refusé.
          </p>
        </div>
      </div>

      {/* Submission Form */}
      <form onSubmit={handleSubmit} className="card" style={{ padding: "32px", marginBottom: 24 }}>
        <h3 style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 18, color: "var(--text)", marginBottom: 20 }}>
          Votre soumission
        </h3>

        <div style={{ marginBottom: 16 }}>
          <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "var(--text)", marginBottom: 8 }}>
            Travail livré
          </label>
          <textarea
            className="input"
            rows={8}
            placeholder="Collez votre travail complet ici :
- Texte, code, liens
- Preuves, explications
- Tout ce qui démontre que vous avez rempli les critères…"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            disabled={submitting}
            required
            style={{ fontFamily: "var(--mono)", fontSize: 12 }}
          />
          <p style={{ fontSize: 11, color: "var(--text-dim)", marginTop: 6 }}>
            Max 5000 caractères
          </p>
        </div>

        {error && (
          <div style={{ background: "rgba(239,68,68,.1)", border: "1px solid rgba(239,68,68,.3)", borderRadius: 8, padding: 12, marginBottom: 16 }}>
            <p style={{ color: "var(--red)", fontSize: 13 }}>❌ {error}</p>
          </div>
        )}

        {success && (
          <div style={{ background: "rgba(29,158,117,.1)", border: "1px solid rgba(29,158,117,.3)", borderRadius: 8, padding: 12, marginBottom: 16 }}>
            <p style={{ color: "var(--teal)", fontSize: 13 }}>✅ Soumission enregistrée ! L'IA analyse…</p>
          </div>
        )}

        {submitting && submitStepInfo.label && (
          <div style={{ marginBottom: 20 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--teal)", marginBottom: 10 }}>
              {submitStep !== "done" && <div className="spinner" style={{ width: 14, height: 14 }} />}
              <strong>{submitStepInfo.label}</strong>
            </div>
            <div style={{ width: "100%", height: 6, background: "var(--border)", borderRadius: 3, overflow: "hidden" }}>
              <div
                style={{
                  height: "100%",
                  width: `${submitStepInfo.progress}%`,
                  background: "linear-gradient(90deg, var(--teal), var(--blue))",
                  transition: "width 0.4s ease",
                }}
              />
            </div>
          </div>
        )}

        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <button type="submit" className="btn-primary" disabled={submitting || !content.trim()} style={{ flex: 1, minWidth: 200 }}>
            {submitting ? "Envoi en cours…" : "Soumettre & lancer l'analyse IA"}
          </button>
          <Link href={`/tasks/${id}`}>
            <button type="button" className="btn-ghost" style={{ padding: "10px 20px" }}>
              Annuler
            </button>
          </Link>
        </div>
      </form>

      {/* Info */}
      <div style={{ background: "rgba(29,158,117,.05)", border: "1px solid rgba(29,158,117,.15)", borderRadius: 12, padding: 20 }}>
        <p style={{ fontSize: 13, color: "var(--text)", lineHeight: 1.7, marginBottom: 12 }}>
          <strong>💡 Conseil :</strong> Relisez les critères d'acceptation avant de soumettre. Plus votre réponse est claire et complète, mieux l'IA pourra vérifier.
        </p>
        <p style={{ fontSize: 13, color: "var(--text-muted)", lineHeight: 1.7 }}>
          <strong>⏱️ Délai:</strong> L'analyse prend généralement 10-30 secondes. Vous verrez le résultat en temps réel sur cette page.
        </p>
      </div>
    </main>
  );
}
