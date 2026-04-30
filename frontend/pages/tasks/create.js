import { useState } from "react";
import { useRouter } from "next/router";
import { useContract } from "../../src/hooks/useContract";
import { useApp } from "../../src/contexts/AppContext";
import { TasksAPI } from "../../src/utils/api";
import { ethers } from "ethers";

const STEPS = {
  idle: { label: null, progress: 0 },
  saving: { label: "Saving task…", progress: 25 },
  signing: { label: "Sign in MetaMask…", progress: 50 },
  confirming: { label: "Confirming tx…", progress: 75 },
  done: { label: "✅ Task created!", progress: 100 },
};

export default function CreateTask() {
  const router = useRouter();
  const { account, connect, createTask, loading: walletLoading } = useContract();
  const { userType, setAccountInfo } = useApp();

  const [form, setForm] = useState({
    title: "",
    description: "",
    criteria: "",
    reward: "0.01",
    deadline: "",
    category: "development",
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [step, setStep] = useState("idle");

  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  const resetForm = () => {
    setForm({
      title: "",
      description: "",
      criteria: "",
      reward: "0.01",
      deadline: "",
      category: "development",
    });
  };

  async function handleSubmit(e) {
    e.preventDefault();
    if (!account) {
      await connect();
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      // 1. Save to DB
      setStep("saving");
      const rewardWei = ethers.parseEther(form.reward).toString();
      const deadline = Math.floor(new Date(form.deadline).getTime() / 1000);

      const dbRes = await TasksAPI.create({
        sponsor_address: account,
        title: form.title,
        description: form.description,
        criteria: form.criteria,
        reward_wei: rewardWei,
        deadline,
        category: form.category,
      });

      const dbTaskId = dbRes.data.id;

      // 2. Sign on blockchain
      setStep("signing");
      const { txHash, chainTaskId } = await createTask({
        title: form.title,
        description: form.description,
        criteria: form.criteria,
        rewardEth: form.reward,
        deadlineDate: form.deadline,
      });

      // 3. Link DB to blockchain
      setStep("confirming");
      if (chainTaskId) {
        await TasksAPI.linkChain(dbTaskId, chainTaskId);
      }

      setStep("done");
      resetForm(); // Clear form after success
      setTimeout(() => router.push(`/tasks/${dbTaskId}`), 1200);
    } catch (err) {
      setError(err.message);
      setStep("idle");
    } finally {
      setSubmitting(false);
    }
  }

  const currentStep = STEPS[step];

  return (
    <main style={{ maxWidth: 680, margin: "0 auto", padding: "48px 24px" }}>
      <div style={{ marginBottom: 36 }}>
        <h1
          style={{
            fontFamily: "var(--sans)",
            fontWeight: 800,
            fontSize: 34,
            color: "var(--text)",
          }}
        >
          Post a Bounty
        </h1>
        <p style={{ color: "var(--text-muted)", marginTop: 8, fontSize: 14 }}>
          Lock funds in escrow. The AI verifies the delivery. Smart contract pays
          automatically.
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="card" style={{ padding: 32, display: "flex", flexDirection: "column", gap: 20 }}>
          <div>
            <label
              style={{
                display: "block",
                fontSize: 12,
                fontWeight: 600,
                color: "var(--text-muted)",
                marginBottom: 6,
                letterSpacing: ".06em",
                textTransform: "uppercase",
              }}
            >
              Task Title
            </label>
            <input
              className="input"
              placeholder="Translate this document EN→FR"
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              required
              disabled={submitting}
            />
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: 12,
                fontWeight: 600,
                color: "var(--text-muted)",
                marginBottom: 6,
                letterSpacing: ".06em",
                textTransform: "uppercase",
              }}
            >
              Description
            </label>
            <textarea
              className="input"
              rows={4}
              placeholder="Describe what needs to be done in detail…"
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              required
              disabled={submitting}
            />
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: 12,
                fontWeight: 600,
                color: "var(--text-muted)",
                marginBottom: 6,
                letterSpacing: ".06em",
                textTransform: "uppercase",
              }}
            >
              Acceptance Criteria{" "}
              <span style={{ color: "var(--teal)" }}>*</span>
            </label>
            <textarea
              className="input"
              rows={4}
              placeholder={
                "1. Translation must be complete\n2. Professional tone\n3. No spelling errors"
              }
              value={form.criteria}
              onChange={(e) => set("criteria", e.target.value)}
              required
              disabled={submitting}
            />
            <p style={{ fontSize: 11, color: "var(--text-dim)", marginTop: 6 }}>
              The AI uses these criteria to evaluate the submission.
            </p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: 12,
                  fontWeight: 600,
                  color: "var(--text-muted)",
                  marginBottom: 6,
                  letterSpacing: ".06em",
                  textTransform: "uppercase",
                }}
              >
                Reward (ETH)
              </label>
              <input
                className="input"
                type="number"
                step="0.001"
                min="0.001"
                placeholder="0.01"
                value={form.reward}
                onChange={(e) => set("reward", e.target.value)}
                required
                disabled={submitting}
              />
            </div>
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: 12,
                  fontWeight: 600,
                  color: "var(--text-muted)",
                  marginBottom: 6,
                  letterSpacing: ".06em",
                  textTransform: "uppercase",
                }}
              >
                Deadline
              </label>
              <input
                className="input"
                type="datetime-local"
                value={form.deadline}
                onChange={(e) => set("deadline", e.target.value)}
                required
                disabled={submitting}
              />
            </div>
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: 12,
                fontWeight: 600,
                color: "var(--text-muted)",
                marginBottom: 6,
                letterSpacing: ".06em",
                textTransform: "uppercase",
              }}
            >
              Category
            </label>
            <select
              className="input"
              value={form.category}
              onChange={(e) => set("category", e.target.value)}
              disabled={submitting}
            >
              {[
                "development",
                "design",
                "content",
                "translation",
                "audit",
                "research",
                "other",
              ].map((c) => (
                <option
                  key={c}
                  value={c}
                  style={{ background: "var(--bg)" }}
                >
                  {c.charAt(0).toUpperCase() + c.slice(1)}
                </option>
              ))}
            </select>
          </div>

          {error && (
            <div
              style={{
                background: "rgba(239,68,68,0.1)",
                border: "1px solid rgba(239,68,68,0.3)",
                borderRadius: 8,
                padding: "12px 16px",
                fontSize: 13,
                color: "#EF4444",
              }}
            >
              {error}
            </div>
          )}

          {/* Progress Bar */}
          {submitting && (
            <div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  fontSize: 13,
                  color: "var(--teal)",
                  marginBottom: 10,
                }}
              >
                <div className="spinner" />
                {currentStep.label}
              </div>
              <div
                style={{
                  width: "100%",
                  height: 6,
                  background: "var(--border)",
                  borderRadius: 3,
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    height: "100%",
                    width: `${currentStep.progress}%`,
                    background: "var(--teal)",
                    transition: "width 0.3s ease",
                  }}
                />
              </div>
            </div>
          )}

          <div
            style={{
              borderTop: "1px solid var(--border)",
              paddingTop: 20,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div style={{ fontFamily: "var(--mono)", fontSize: 12, color: "var(--text-muted)" }}>
              {form.reward && (
                <span>
                  Locking{" "}
                  <span style={{ color: "var(--teal)" }}>
                    {form.reward} ETH
                  </span>{" "}
                  in escrow
                </span>
              )}
            </div>
            <button
              type="submit"
              className="btn-primary"
              disabled={submitting}
              style={{
                padding: "10px 24px",
                fontSize: 13,
                opacity: submitting ? 0.6 : 1,
              }}
            >
              {submitting ? "Processing…" : "Post Bounty"}
            </button>
          </div>
        </div>
      </form>
    </main>
  );
}


  return (
    <main style={{ maxWidth:680, margin:"0 auto", padding:"48px 24px" }}>
      <div style={{ marginBottom:36 }}>
        <h1 style={{ fontFamily:"var(--sans)",fontWeight:800,fontSize:34,color:"var(--text)" }}>Post a Bounty</h1>
        <p style={{ color:"var(--text-muted)",marginTop:8,fontSize:14 }}>
          Lock funds in escrow. The AI verifies the delivery. Smart contract pays automatically.
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="card" style={{ padding:32, display:"flex", flexDirection:"column", gap:20 }}>

          <div>
            <label style={{ display:"block",fontSize:12,fontWeight:600,color:"var(--text-muted)",marginBottom:6,letterSpacing:".06em",textTransform:"uppercase" }}>Task Title</label>
            <input className="input" placeholder="Translate this document EN→FR" value={form.title}
              onChange={e => set("title", e.target.value)} required />
          </div>

          <div>
            <label style={{ display:"block",fontSize:12,fontWeight:600,color:"var(--text-muted)",marginBottom:6,letterSpacing:".06em",textTransform:"uppercase" }}>Description</label>
            <textarea className="input" rows={4} placeholder="Describe what needs to be done in detail…"
              value={form.description} onChange={e => set("description", e.target.value)} required />
          </div>

          <div>
            <label style={{ display:"block",fontSize:12,fontWeight:600,color:"var(--text-muted)",marginBottom:6,letterSpacing:".06em",textTransform:"uppercase" }}>
              Acceptance Criteria <span style={{ color:"var(--teal)" }}>*</span>
            </label>
            <textarea className="input" rows={4}
              placeholder={"1. Translation must be complete\n2. Professional tone\n3. No spelling errors"}
              value={form.criteria} onChange={e => set("criteria", e.target.value)} required />
            <p style={{ fontSize:11,color:"var(--text-dim)",marginTop:6 }}>The AI uses these criteria to evaluate the submission.</p>
          </div>

          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
            <div>
              <label style={{ display:"block",fontSize:12,fontWeight:600,color:"var(--text-muted)",marginBottom:6,letterSpacing:".06em",textTransform:"uppercase" }}>Reward (ETH)</label>
              <input className="input" type="number" step="0.001" min="0.001" placeholder="0.01"
                value={form.reward} onChange={e => set("reward", e.target.value)} required />
            </div>
            <div>
              <label style={{ display:"block",fontSize:12,fontWeight:600,color:"var(--text-muted)",marginBottom:6,letterSpacing:".06em",textTransform:"uppercase" }}>Deadline</label>
              <input className="input" type="datetime-local"
                value={form.deadline} onChange={e => set("deadline", e.target.value)} required />
            </div>
          </div>

          <div>
            <label style={{ display:"block",fontSize:12,fontWeight:600,color:"var(--text-muted)",marginBottom:6,letterSpacing:".06em",textTransform:"uppercase" }}>Category</label>
            <select className="input" value={form.category} onChange={e => set("category", e.target.value)}>
              {["development","design","content","translation","audit","research","other"].map(c => (
                <option key={c} value={c} style={{ background:"var(--bg)" }}>{c.charAt(0).toUpperCase()+c.slice(1)}</option>
              ))}
            </select>
          </div>

          {error && (
            <div style={{ background:"rgba(239,68,68,0.1)",border:"1px solid rgba(239,68,68,0.3)",borderRadius:8,padding:"12px 16px",fontSize:13,color:"#EF4444" }}>
              {error}
            </div>
          )}

          {stepLabels[step] && (
            <div style={{ display:"flex",alignItems:"center",gap:10,fontSize:13,color:"var(--teal)" }}>
              {step !== "done" && <div className="spinner"/>}
              {stepLabels[step]}
            </div>
          )}

          <div style={{ borderTop:"1px solid var(--border)", paddingTop:20, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
            <div style={{ fontFamily:"var(--mono)",fontSize:12,color:"var(--text-muted)" }}>
              {form.reward && <span>Locking <span style={{ color:"var(--teal)" }}>{form.reward} ETH</span> in escrow</span>}
            </div>
            <button className="btn-primary" type="submit" disabled={submitting || walletLoading}
              style={{ padding:"12px 32px" }}>
              {!account ? "Connect & Post" : submitting ? "Processing…" : "Post Bounty"}
            </button>
          </div>
        </div>
      </form>
    </main>
  );
}