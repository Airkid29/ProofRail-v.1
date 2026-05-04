import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useContract } from "../../src/hooks/useContract";
import { TasksAPI } from "../../src/utils/api";
import { ethers } from "ethers";

const STATUS_LABELS = {
  open: "Ouverte",
  inprogress: "En cours",
  submitted: "Soumise (IA)",
  validated: "Validée",
  rejected: "Refusée",
  needs_revision: "Révision demandée",
};
const STATUS_CLS = {
  open: "badge-open",
  inprogress: "badge-inprogress",
  submitted: "badge-submitted",
  validated: "badge-validated",
  rejected: "badge-rejected",
  needs_revision: "badge-revision",
};

const SUBMIT_STEPS = {
  idle: { label: null, progress: 0 },
  prepare: { label: "Préparation…", progress: 15 },
  chain: { label: "Signature on-chain (MetaMask)…", progress: 45 },
  upload: { label: "Envoi au serveur…", progress: 70 },
  waitAi: { label: "Soumission enregistrée — analyse IA…", progress: 88 },
  done: { label: "Terminé", progress: 100 },
};

function ScoreRing({ score }) {
  const r = 36;
  const c = 2 * Math.PI * r;
  const pct = ((score || 0) / 100) * c;
  const col = score >= 75 ? "var(--teal)" : score >= 50 ? "var(--gold)" : "var(--red)";
  return (
    <svg width={90} height={90} viewBox="0 0 90 90">
      <circle cx={45} cy={45} r={r} fill="none" stroke="var(--border)" strokeWidth={7} />
      <circle
        cx={45}
        cy={45}
        r={r}
        fill="none"
        stroke={col}
        strokeWidth={7}
        strokeDasharray={c}
        strokeDashoffset={c - pct}
        strokeLinecap="round"
        transform="rotate(-90 45 45)"
        style={{ transition: "stroke-dashoffset 0.8s ease" }}
      />
      <text x={45} y={49} textAnchor="middle" fill={col} fontSize={16} fontWeight={700} fontFamily="var(--mono)">
        {score}
      </text>
    </svg>
  );
}

export default function TaskDetail() {
  const router = useRouter();
  const { id } = router.query;
  const { account, connect, acceptTask, submitProofOnChain } = useContract();

  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitStep, setSubmitStep] = useState("idle");
  const [error, setError] = useState(null);
  const [aiResult, setAiResult] = useState(null);

  const loadAiFromSubmission = useCallback(
    async (taskId) => {
      try {
        const r = await TasksAPI.verify(taskId);
        if (r.data && (r.data.ai_score != null || r.data.ai_decision)) setAiResult(r.data);
      } catch {
        /* ignore */
      }
    },
    []
  );

  const loadTask = useCallback(async () => {
    if (!id) return;
    try {
      const r = await TasksAPI.get(id);
      setTask(r.data);
      const st = r.data.status;
      if (st === "submitted") await loadAiFromSubmission(id);
      if (["validated", "rejected", "needs_revision"].includes(st)) {
        await loadAiFromSubmission(id);
      }
    } catch {
      setTask(null);
    } finally {
      setLoading(false);
    }
  }, [id, loadAiFromSubmission]);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    loadTask();
  }, [id, loadTask]);

  const shouldPollAi = task?.status === "submitted";

  useEffect(() => {
    if (!id || !shouldPollAi) return undefined;

    const interval = setInterval(async () => {
      try {
        const r = await TasksAPI.get(id);
        setTask(r.data);
        await loadAiFromSubmission(id);
      } catch {
        /* ignore */
      }
    }, 2500);

    return () => clearInterval(interval);
  }, [id, shouldPollAi, loadAiFromSubmission]);

  async function handleAccept() {
    if (!account) {
      await connect();
      return;
    }
    setError(null);
    try {
      if (task.chain_task_id) await acceptTask(task.chain_task_id);
      await TasksAPI.accept(id, account);
      await loadTask();
    } catch (e) {
      setError(e.message || "Acceptation impossible");
    }
  }

  async function handleSubmit(e) {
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
      let body = content;
      if (task.chain_task_id) {
        setSubmitStep("chain");
        await submitProofOnChain(task.chain_task_id, content.slice(0, 200));
        body = content;
      } else {
        setSubmitStep("upload");
      }
      setSubmitStep("upload");
      await TasksAPI.submit(id, { contributor_address: account, content: body });
      setContent("");
      setSubmitStep("waitAi");
      await loadTask();
      setSubmitStep("done");
    } catch (e) {
      setError(e.message || "Échec de la soumission");
      setSubmitStep("idle");
    } finally {
      setSubmitting(false);
      setTimeout(() => setSubmitStep("idle"), 800);
    }
  }

  if (loading)
    return (
      <div style={{ maxWidth: 800, margin: "60px auto", padding: "0 24px" }}>
        <div className="shimmer" style={{ height: 200, borderRadius: 12 }} />
      </div>
    );

  if (!task)
    return (
      <div style={{ textAlign: "center", padding: 80 }}>
        <p style={{ color: "var(--text-muted)" }}>Tâche introuvable.</p>
      </div>
    );

  const rewardEth = task.reward_wei ? parseFloat(ethers.formatEther(task.reward_wei)).toFixed(4) : "?";
  const deadline = new Date(task.deadline * 1000).toLocaleString();
  const isOwner = account?.toLowerCase() === task.sponsor_address?.toLowerCase();
  const isContributor = account?.toLowerCase() === task.contributor_address?.toLowerCase();
  const canAccept = task.status === "open" && account && !isOwner;
  const canSubmit =
    (task.status === "inprogress" || task.status === "needs_revision") && account && isContributor;
  const lastSub = task.submissions?.[0];
  const showAiLink = lastSub || task.status === "submitted" || ["validated", "rejected", "needs_revision"].includes(task.status);
  const submitStepInfo = SUBMIT_STEPS[submitStep] || SUBMIT_STEPS.idle;

  return (
    <main style={{ maxWidth: 820, margin: "0 auto", padding: "48px 24px" }}>

      <div className="card" style={{ padding: "28px 32px", marginBottom: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, flexWrap: "wrap" }}>
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
              <span className={`badge ${STATUS_CLS[task.status] || "badge-open"}`}>{STATUS_LABELS[task.status]}</span>
              <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)", textTransform: "uppercase" }}>
                {task.category}
              </span>
              {shouldPollAi && (
                <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--teal)" }}>IA en cours…</span>
              )}
            </div>
            <h1 style={{ fontFamily: "var(--sans)", fontWeight: 800, fontSize: 28, color: "var(--text)", marginBottom: 8 }}>
              {task.title}
            </h1>
            <p style={{ fontSize: 13, fontFamily: "var(--mono)", color: "var(--text-dim)" }}>
              Sponsor : {task.sponsor_address?.slice(0, 6)}…{task.sponsor_address?.slice(-4)}
            </p>
            {task.contributor_address && (
              <p style={{ fontSize: 12, fontFamily: "var(--mono)", color: "var(--text-muted)", marginTop: 6 }}>
                Contributeur : {task.contributor_address.slice(0, 6)}…{task.contributor_address.slice(-4)}
              </p>
            )}
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontFamily: "var(--mono)", fontSize: 32, fontWeight: 700, color: "var(--teal)" }}>{rewardEth}</div>
            <div style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)" }}>ETH verrouillés</div>
          </div>
        </div>
      </div>

      {showAiLink && (
        <div
          className="card"
          style={{
            padding: "16px 24px",
            marginBottom: 20,
            borderColor: "var(--teal-dim)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: 14, color: "var(--text)", marginBottom: 4 }}>Vérification IA</div>
            <p style={{ fontSize: 13, color: "var(--text-muted)", maxWidth: 520, lineHeight: 1.5 }}>
              Après chaque livrable, le modèle compare votre texte aux critères d’acceptation, attribue un score et une décision
              (validé, révision, refus). Détail sur la page dédiée.
            </p>
          </div>
          <Link href={`/tasks/${id}/verify`}>
            <button type="button" className="btn-primary" style={{ padding: "10px 20px", fontSize: 13 }}>
              Voir le rapport IA
            </button>
          </Link>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16, marginBottom: 20 }}>
        <div className="card" style={{ padding: "20px 24px" }}>
          <h3
            style={{
              fontFamily: "var(--sans)",
              fontWeight: 700,
              fontSize: 13,
              color: "var(--text-muted)",
              letterSpacing: ".06em",
              textTransform: "uppercase",
              marginBottom: 12,
            }}
          >
            Description
          </h3>
          <p style={{ fontSize: 14, color: "var(--text)", lineHeight: 1.7 }}>{task.description}</p>
        </div>

        <div className="card" style={{ padding: "20px 24px" }}>
          <h3
            style={{
              fontFamily: "var(--sans)",
              fontWeight: 700,
              fontSize: 13,
              color: "var(--teal)",
              letterSpacing: ".06em",
              textTransform: "uppercase",
              marginBottom: 12,
            }}
          >
            Critères d’acceptation
          </h3>
          <pre style={{ fontSize: 13, color: "var(--text)", lineHeight: 1.8, whiteSpace: "pre-wrap", fontFamily: "var(--mono)" }}>
            {task.criteria}
          </pre>
        </div>
      </div>

      <div className="card" style={{ padding: "14px 24px", marginBottom: 20, display: "flex", gap: 24, flexWrap: "wrap" }}>
        <div>
          <span style={{ fontSize: 11, color: "var(--text-dim)", textTransform: "uppercase", letterSpacing: ".06em" }}>Échéance</span>
          <br />
          <span style={{ fontFamily: "var(--mono)", fontSize: 13, color: "var(--text)" }}>{deadline}</span>
        </div>
        {task.chain_task_id && (
          <div>
            <span style={{ fontSize: 11, color: "var(--text-dim)", textTransform: "uppercase", letterSpacing: ".06em" }}>
              ID on-chain
            </span>
            <br />
            <span style={{ fontFamily: "var(--mono)", fontSize: 13, color: "var(--teal)" }}>#{task.chain_task_id}</span>
          </div>
        )}
      </div>

      {aiResult && aiResult.ai_score != null && (
        <div
          className="card"
          style={{
            padding: "24px 28px",
            marginBottom: 20,
            borderColor:
              aiResult.ai_decision === "validated"
                ? "var(--teal)"
                : aiResult.ai_decision === "rejected"
                  ? "var(--red)"
                  : "var(--gold)",
          }}
        >
          <h3
            style={{
              fontFamily: "var(--sans)",
              fontWeight: 700,
              fontSize: 13,
              color: "var(--text-muted)",
              letterSpacing: ".06em",
              textTransform: "uppercase",
              marginBottom: 16,
            }}
          >
            Résultat IA (aperçu)
          </h3>
          <div style={{ display: "flex", gap: 24, alignItems: "flex-start", flexWrap: "wrap" }}>
            <ScoreRing score={aiResult.ai_score} />
            <div style={{ flex: 1, minWidth: 200 }}>
              <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 10 }}>
                <span
                  className={`badge ${
                    aiResult.ai_decision === "validated"
                      ? "badge-validated"
                      : aiResult.ai_decision === "rejected"
                        ? "badge-rejected"
                        : "badge-revision"
                  }`}
                >
                  {(aiResult.ai_decision || "").replace("_", " ").toUpperCase()}
                </span>
              </div>
              <p style={{ fontSize: 14, color: "var(--text)", lineHeight: 1.7, marginBottom: aiResult.ai_suggestions ? 10 : 0 }}>
                {aiResult.ai_explanation}
              </p>
              {aiResult.ai_suggestions && (
                <p style={{ fontSize: 13, color: "var(--gold)", lineHeight: 1.6, fontStyle: "italic" }}>{aiResult.ai_suggestions}</p>
              )}
              <Link href={`/tasks/${id}/verify`} style={{ fontSize: 13, color: "var(--teal)", marginTop: 12, display: "inline-block" }}>
                Rapport complet →
              </Link>
            </div>
          </div>
        </div>
      )}

      {lastSub && (
        <div className="card" style={{ padding: "20px 24px", marginBottom: 20 }}>
          <h3
            style={{
              fontFamily: "var(--sans)",
              fontWeight: 700,
              fontSize: 13,
              color: "var(--text-muted)",
              letterSpacing: ".06em",
              textTransform: "uppercase",
              marginBottom: 12,
            }}
          >
            Dernière soumission
          </h3>
          <p style={{ fontSize: 11, fontFamily: "var(--mono)", color: "var(--text-dim)", marginBottom: 8 }}>
            Par {lastSub.contributor_address?.slice(0, 6)}…{lastSub.contributor_address?.slice(-4)} ·{" "}
            {new Date(lastSub.submitted_at * 1000).toLocaleString()}
          </p>
          <p style={{ fontSize: 14, color: "var(--text)", lineHeight: 1.7, whiteSpace: "pre-wrap" }}>{lastSub.content}</p>
        </div>
      )}

      {!account && (
        <div className="card" style={{ padding: "24px", textAlign: "center" }}>
          <p style={{ color: "var(--text-muted)", marginBottom: 16 }}>Connectez un wallet pour interagir avec cette tâche.</p>
          <button type="button" className="btn-primary" onClick={connect}>
            Connecter le wallet
          </button>
        </div>
      )}

      {canAccept && (
        <div className="card" style={{ padding: "24px", textAlign: "center" }}>
          <p style={{ color: "var(--text-muted)", marginBottom: 12, fontSize: 14 }}>
            1) Accepter enregistre votre adresse comme contributeur (base + chaîne si configurée). 2) Vous pourrez soumettre le livrable.
          </p>
          <button type="button" className="btn-primary" onClick={handleAccept}>
            Accepter la tâche
          </button>
        </div>
      )}

      {canSubmit && (
        <>
          <div className="card" style={{ padding: "24px", textAlign: "center", background: "rgba(29,158,117,0.05)", border: "1px solid rgba(29,158,117,0.2)", marginBottom: 20 }}>
            <p style={{ color: "var(--text)", marginBottom: 12, fontSize: 14, fontWeight: 600 }}>
              Préférez-vous un formulaire détaillé avec guide complet?
            </p>
            <Link href={`/tasks/${id}/submit`}>
              <button type="button" className="btn-primary" style={{ padding: "10px 24px" }}>
                Aller au formulaire de soumission complète →
              </button>
            </Link>
          </div>

          <form onSubmit={handleSubmit} className="card" style={{ padding: "24px 28px" }}>
            <h3 style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 16, color: "var(--text)", marginBottom: 16 }}>
              Soumettre le livrable
            </h3>
            <textarea
              className="input"
              rows={6}
              placeholder="Collez votre travail, liens ou preuves…"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              required
              disabled={submitting}
              style={{ marginBottom: 12 }}
            />
            {error && <p style={{ color: "var(--red)", fontSize: 13, marginBottom: 12 }}>{error}</p>}

            {submitting && submitStepInfo.label && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: "var(--teal)", marginBottom: 8 }}>
                  {submitStep !== "done" && <div className="spinner" />}
                {submitStepInfo.label}
              </div>
              <div style={{ width: "100%", height: 6, background: "var(--border)", borderRadius: 3, overflow: "hidden" }}>
                <div
                  style={{
                    height: "100%",
                    width: `${submitStepInfo.progress}%`,
                    background: "var(--teal)",
                    transition: "width 0.35s ease",
                  }}
                />
              </div>
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <p style={{ fontSize: 12, color: "var(--text-dim)", maxWidth: 400 }}>
              L’IA analysera ce texte par rapport aux critères. Le formulaire se vide après envoi réussi.
            </p>
            <button className="btn-primary" type="submit" disabled={submitting}>
              {submitting ? "Envoi…" : "Soumettre & lancer la vérification IA"}
            </button>
          </div>
          </form>
        </>
      )}

      {shouldPollAi && (
        <div
          style={{
            textAlign: "center",
            padding: "32px",
            color: "var(--teal)",
            fontFamily: "var(--mono)",
            fontSize: 13,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
          }}
        >
          <div className="spinner" /> Analyse IA en cours — la page se met à jour automatiquement.
        </div>
      )}
    </main>
  );
}
