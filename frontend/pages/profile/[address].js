import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { ReputationAPI } from "../../src/utils/api";
import { useApp } from "../../src/contexts/AppContext";
import { ethers } from "ethers";

export default function Profile() {
  const router = useRouter();
  const { address } = router.query;
  const { account } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("overview");

  useEffect(() => {
    if (!address) return;
    (async () => {
      try {
        const result = await ReputationAPI.get(address);
        setData(result.data || result);
      } catch (err) {
        console.error("Error:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [address]);

  if (loading) {
    return (
      <main style={{ maxWidth: 1000, margin: "0 auto", padding: "48px 24px" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {[1, 2, 3].map((i) => (
            <div key={i} className="shimmer" style={{ height: 150, borderRadius: 12 }} />
          ))}
        </div>
      </main>
    );
  }

  if (error || !data) {
    return (
      <main style={{ maxWidth: 1000, margin: "0 auto", padding: "48px 24px" }}>
        <div className="card" style={{ padding: "60px 24px", textAlign: "center" }}>
          <h2 style={{ color: "var(--text)", marginBottom: 16, fontWeight: 700, fontSize: 20 }}>
            Profile Not Found
          </h2>
          <p style={{ color: "var(--text-muted)", marginBottom: 24 }}>
            {error || "This profile doesn't have reputation data yet."}
          </p>
          <Link href="/tasks">
            <button className="btn-primary">Explore Bounties</button>
          </Link>
        </div>
      </main>
    );
  }

  const isOwnProfile = account?.toLowerCase() === address?.toLowerCase();
  const onchain = data.onchain || {};
  const local = data.local || {};
  const history = data.history || [];

  const tasksCompleted = local.tasks_completed || onchain.tasksCompleted || 0;
  const tasksRejected = local.tasks_rejected || onchain.tasksRejected || 0;
  const reputationScore = local.reputation_score || onchain.reputationScore || 0;
  const totalEarned = local.total_earned_wei
    ? parseFloat(ethers.formatEther(local.total_earned_wei)).toFixed(4)
    : onchain.totalEarned
    ? parseFloat(onchain.totalEarned).toFixed(4)
    : "0";
  const successRate =
    tasksCompleted + tasksRejected > 0
      ? ((tasksCompleted / (tasksCompleted + tasksRejected)) * 100).toFixed(1)
      : 0;

  const shortAddr = `${address?.slice(0, 8)}…${address?.slice(-6)}`;

  return (
    <main style={{ maxWidth: 1000, margin: "0 auto", padding: "48px 24px" }}>
      {/* Header Card */}
      <div className="card" style={{ padding: "32px", marginBottom: 32, background: "linear-gradient(135deg, rgba(29,158,117,0.1), rgba(37,99,235,0.05))" }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 24, flexWrap: "wrap" }}>
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
              <div style={{
                width: 80,
                height: 80,
                background: "linear-gradient(135deg, var(--teal), var(--blue))",
                borderRadius: 12,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: "var(--mono)",
                fontWeight: 700,
                fontSize: 28,
                color: "#fff",
              }}>
                {address?.[2].toUpperCase()}
              </div>
              <div>
                <h1 style={{ fontFamily: "var(--sans)", fontSize: 32, fontWeight: 800, color: "var(--text)", margin: 0, marginBottom: 8 }}>
                  {shortAddr}
                </h1>
                <p style={{ color: "var(--text-muted)", fontSize: 12, fontFamily: "var(--mono)", margin: 0 }}>
                  {address}
                </p>
                {isOwnProfile && (
                  <span style={{
                    display: "inline-block",
                    marginTop: 12,
                    background: "rgba(29,158,117,0.2)",
                    color: "var(--teal)",
                    padding: "4px 12px",
                    borderRadius: 6,
                    fontSize: 11,
                    fontWeight: 600,
                    textTransform: "uppercase",
                    letterSpacing: ".05em"
                  }}>
                    Your Profile
                  </span>
                )}
              </div>
            </div>
          </div>
          <div style={{ textAlign: "right", flexShrink: 0 }}>
            <div style={{ fontFamily: "var(--mono)", fontSize: 48, fontWeight: 800, color: "var(--teal)", lineHeight: 1 }}>
              {reputationScore}
            </div>
            <p style={{ fontSize: 12, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: ".05em", margin: 0, marginTop: 8 }}>
              Reputation Score
            </p>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 32 }}>
        <div className="card" style={{ padding: "24px 20px" }}>
          <p style={{ fontSize: 11, color: "var(--text-dim)", textTransform: "uppercase", letterSpacing: ".05em", margin: 0, marginBottom: 12 }}>
            Tasks Completed
          </p>
          <div style={{ fontSize: 40, fontWeight: 800, color: "var(--teal)", fontFamily: "var(--mono)", lineHeight: 1, marginBottom: 8 }}>
            {tasksCompleted}
          </div>
          <p style={{ fontSize: 12, color: "var(--text-muted)", margin: 0 }}>
            Verified & Paid
          </p>
        </div>

        <div className="card" style={{ padding: "24px 20px" }}>
          <p style={{ fontSize: 11, color: "var(--text-dim)", textTransform: "uppercase", letterSpacing: ".05em", margin: 0, marginBottom: 12 }}>
            Success Rate
          </p>
          <div style={{ fontSize: 40, fontWeight: 800, color: "var(--blue)", fontFamily: "var(--mono)", lineHeight: 1, marginBottom: 8 }}>
            {successRate}%
          </div>
          <p style={{ fontSize: 12, color: "var(--text-muted)", margin: 0 }}>
            {tasksRejected} Rejected
          </p>
        </div>

        <div className="card" style={{ padding: "24px 20px" }}>
          <p style={{ fontSize: 11, color: "var(--text-dim)", textTransform: "uppercase", letterSpacing: ".05em", margin: 0, marginBottom: 12 }}>
            Total Earned
          </p>
          <div style={{ fontSize: 40, fontWeight: 800, color: "var(--gold)", fontFamily: "var(--mono)", lineHeight: 1, marginBottom: 8 }}>
            {totalEarned}
          </div>
          <p style={{ fontSize: 12, color: "var(--text-muted)", margin: 0 }}>
            ETH
          </p>
        </div>

        <div className="card" style={{ padding: "24px 20px" }}>
          <p style={{ fontSize: 11, color: "var(--text-dim)", textTransform: "uppercase", letterSpacing: ".05em", margin: 0, marginBottom: 12 }}>
            Avg per Task
          </p>
          <div style={{ fontSize: 40, fontWeight: 800, color: "var(--text)", fontFamily: "var(--mono)", lineHeight: 1, marginBottom: 8 }}>
            {tasksCompleted > 0 ? (parseFloat(totalEarned) / tasksCompleted).toFixed(3) : "0"}
          </div>
          <p style={{ fontSize: 12, color: "var(--text-muted)", margin: 0 }}>
            ETH
          </p>
        </div>
      </div>

      {/* Chain Badge */}
      {onchain && Object.keys(onchain).length > 0 && (
        <div className="card" style={{ padding: "16px 20px", marginBottom: 32, background: "rgba(29,158,117,0.08)", border: "1px solid rgba(29,158,117,0.2)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: 18 }}>⛓️</span>
            <div>
              <p style={{ fontSize: 13, fontWeight: 600, color: "var(--text)", margin: 0 }}>
                Verified On-Chain
              </p>
              <p style={{ fontSize: 12, color: "var(--text-muted)", margin: 0, marginTop: 2 }}>
                This reputation is also recorded on the blockchain
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: "flex", gap: 8, marginBottom: 24, borderBottom: "1px solid var(--border)", paddingBottom: 16 }}>
        {[
          { id: "overview", label: "Overview" },
          { id: "history", label: `Completed Tasks (${history.length})` },
        ].map(({ id, label }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            style={{
              background: activeTab === id ? "var(--teal)" : "transparent",
              color: activeTab === id ? "#fff" : "var(--text-muted)",
              border: activeTab === id ? "none" : "1px solid var(--border)",
              padding: "8px 16px",
              borderRadius: 6,
              fontFamily: "var(--sans)",
              fontWeight: 600,
              fontSize: 12,
              cursor: "pointer",
              textTransform: "uppercase",
              letterSpacing: ".05em",
              transition: "all 0.2s ease",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === "overview" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
          <div className="card" style={{ padding: "24px" }}>
            <h3 style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14, color: "var(--text-muted)", margin: 0, marginBottom: 16, textTransform: "uppercase", letterSpacing: ".05em" }}>
              📊 Statistics
            </h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {[
                { label: "Completed Tasks", value: tasksCompleted, color: "var(--teal)" },
                { label: "Rejected Tasks", value: tasksRejected, color: "var(--red)" },
                { label: "Success Rate", value: successRate + "%", color: "var(--blue)" },
              ].map(({ label, value, color }) => (
                <div key={label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ color: "var(--text-muted)", fontSize: 13 }}>{label}</span>
                  <span style={{ color, fontWeight: 600, fontFamily: "var(--mono)", fontSize: 14 }}>{value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card" style={{ padding: "24px" }}>
            <h3 style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14, color: "var(--text-muted)", margin: 0, marginBottom: 16, textTransform: "uppercase", letterSpacing: ".05em" }}>
              💰 Earnings
            </h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <span style={{ color: "var(--text-muted)", fontSize: 13 }}>Total Earned</span>
                <div style={{ fontSize: 24, fontFamily: "var(--mono)", fontWeight: 700, color: "var(--gold)", marginTop: 6 }}>
                  {totalEarned} ETH
                </div>
              </div>
              <div style={{ width: "100%", height: 1, background: "var(--border)" }} />
              <div>
                <span style={{ color: "var(--text-muted)", fontSize: 13 }}>Average Reward</span>
                <div style={{ fontSize: 18, fontFamily: "var(--mono)", fontWeight: 700, color: "var(--text)", marginTop: 6 }}>
                  {tasksCompleted > 0 ? (parseFloat(totalEarned) / tasksCompleted).toFixed(4) : "0"} ETH
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "history" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {history.length > 0 ? (
            history.map((task, idx) => (
              <div
                key={idx}
                className="card"
                style={{
                  padding: "20px 24px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 16,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ flex: 1, minWidth: 200 }}>
                  <h4 style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 15, color: "var(--text)", margin: 0, marginBottom: 6 }}>
                    {task.title || "Untitled Task"}
                  </h4>
                  <p style={{ fontSize: 12, color: "var(--text-muted)", margin: 0, fontFamily: "var(--mono)" }}>
                    {task.verified_at ? new Date(task.verified_at * 1000).toLocaleDateString() : "Pending"}
                  </p>
                </div>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <div style={{ fontFamily: "var(--mono)", fontSize: 16, fontWeight: 700, color: "var(--teal)", marginBottom: 6 }}>
                    {task.reward_wei ? parseFloat(ethers.formatEther(task.reward_wei)).toFixed(4) : "?"} ETH
                  </div>
                  {task.ai_score && (
                    <div style={{ fontFamily: "var(--mono)", fontSize: 12, color: task.ai_score >= 75 ? "var(--teal)" : task.ai_score >= 50 ? "var(--gold)" : "var(--red)" }}>
                      Score {task.ai_score}/100
                    </div>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="card" style={{ padding: "40px 24px", textAlign: "center" }}>
              <p style={{ color: "var(--text-muted)", fontSize: 14, margin: 0 }}>
                No completed tasks yet.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Footer CTA */}
      <div style={{ display: "flex", gap: 12, justifyContent: "center", marginTop: 40 }}>
        <Link href="/tasks">
          <button className="btn-primary" style={{ padding: "10px 24px" }}>
            Explore Bounties
          </button>
        </Link>
        {!isOwnProfile && (
          <Link href={`/tasks?sponsor=${address}`}>
            <button className="btn-secondary" style={{ padding: "10px 24px" }}>
              View Related Tasks
            </button>
          </Link>
        )}
      </div>
    </main>
  );
}