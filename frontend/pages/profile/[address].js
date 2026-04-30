import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import { ReputationAPI } from "../../src/utils/api";
import { ethers } from "ethers";

export default function Profile() {
  const router    = useRouter();
  const { address } = router.query;
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!address) return;
    ReputationAPI.get(address)
      .then(r => setData(r.data))
      .finally(() => setLoading(false));
  }, [address]);

  if (loading) return <div style={{ maxWidth:700,margin:"60px auto",padding:"0 24px" }}><div className="shimmer" style={{ height:200,borderRadius:12 }}/></div>;

  const rep     = data?.onchain || data?.local;
  const score   = rep?.reputationScore  || 0;
  const done    = rep?.tasksCompleted   || 0;
  const failed  = rep?.tasksRejected    || 0;
  const earned  = rep?.totalEarned ? parseFloat(ethers.formatEther(rep.totalEarned.toString())).toFixed(4) : "0";
  const history = data?.history || [];

  return (
    <main style={{ maxWidth:760, margin:"0 auto", padding:"48px 24px" }}>

      {/* Header */}
      <div className="card" style={{ padding:"32px",marginBottom:20 }}>
        <div style={{ display:"flex",gap:24,alignItems:"center",flexWrap:"wrap" }}>
          <div style={{ width:64,height:64,borderRadius:12,background:"var(--teal-glow)",border:"2px solid var(--teal)",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"var(--mono)",fontWeight:700,fontSize:20,color:"var(--teal)" }}>
            {address?.slice(2,4).toUpperCase()}
          </div>
          <div>
            <h1 style={{ fontFamily:"var(--mono)",fontSize:18,fontWeight:700,color:"var(--text)" }}>
              {address?.slice(0,8)}…{address?.slice(-6)}
            </h1>
            <p style={{ fontSize:12,color:"var(--text-muted)",marginTop:4 }}>Contributor Profile</p>
          </div>
          <div style={{ marginLeft:"auto",textAlign:"right" }}>
            <div style={{ fontFamily:"var(--mono)",fontSize:36,fontWeight:700,color:"var(--teal)" }}>{score}</div>
            <div style={{ fontSize:11,color:"var(--text-muted)",textTransform:"uppercase",letterSpacing:".06em" }}>Reputation Score</div>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:16,marginBottom:20 }}>
        {[
          { v: done,    l: "Tasks Completed", c: "var(--teal)" },
          { v: failed,  l: "Tasks Rejected",  c: "var(--red)"  },
          { v: earned + " ETH", l: "Total Earned", c: "var(--gold)" },
        ].map(({ v, l, c }) => (
          <div key={l} className="card" style={{ padding:"20px 24px",textAlign:"center" }}>
            <div style={{ fontFamily:"var(--mono)",fontSize:26,fontWeight:700,color:c,marginBottom:6 }}>{v}</div>
            <div style={{ fontSize:12,color:"var(--text-muted)" }}>{l}</div>
          </div>
        ))}
      </div>

      {/* Onchain badge */}
      {data?.onchain && (
        <div style={{ display:"flex",alignItems:"center",gap:8,marginBottom:20,padding:"10px 16px",background:"rgba(29,158,117,0.08)",border:"1px solid rgba(29,158,117,0.2)",borderRadius:8 }}>
          <span style={{ color:"var(--teal)",fontSize:14 }}>⛓</span>
          <span style={{ fontFamily:"var(--mono)",fontSize:12,color:"var(--teal)" }}>Reputation verified onchain</span>
        </div>
      )}

      {/* History */}
      <div className="card" style={{ padding:"24px 28px" }}>
        <h3 style={{ fontFamily:"var(--sans)",fontWeight:700,fontSize:14,color:"var(--text-muted)",letterSpacing:".06em",textTransform:"uppercase",marginBottom:16 }}>
          Completed Tasks ({history.length})
        </h3>
        {history.length === 0
          ? <p style={{ color:"var(--text-dim)",fontSize:13 }}>No completed tasks yet.</p>
          : history.map((h, i) => (
              <div key={i} style={{ display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 0",borderBottom: i < history.length-1 ? "1px solid var(--border)" : "none" }}>
                <div>
                  <div style={{ fontFamily:"var(--sans)",fontWeight:600,fontSize:14,color:"var(--text)" }}>{h.title}</div>
                  <div style={{ fontFamily:"var(--mono)",fontSize:11,color:"var(--text-dim)",marginTop:4 }}>
                    {new Date(h.verified_at * 1000).toLocaleDateString()}
                  </div>
                </div>
                <div style={{ textAlign:"right" }}>
                  <div style={{ fontFamily:"var(--mono)",fontSize:14,color:"var(--teal)" }}>
                    {parseFloat(ethers.formatEther(h.reward_wei)).toFixed(4)} ETH
                  </div>
                  {h.ai_score && <div style={{ fontFamily:"var(--mono)",fontSize:11,color:"var(--text-dim)" }}>Score {h.ai_score}/100</div>}
                </div>
              </div>
            ))
        }
      </div>
    </main>
  );
}