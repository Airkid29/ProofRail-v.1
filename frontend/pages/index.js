import Link from "next/link";
import { useContract } from "../src/hooks/useContract";
import { useApp } from "../src/contexts/AppContext";

export default function Home() {
  const { account, connect, loading } = useContract();
  const { userRole, mounted } = useApp();

  const steps = [
    { n:"01", label:"Sponsor", title:"Post & Lock", desc:"Create a task and lock the reward in escrow. Funds are safe until delivery." },
    { n:"02", label:"Contributor", title:"Build & Submit", desc:"Accept the task, do the work, submit your proof of completion." },
    { n:"03", label:"AI Agent", title:"Verify", desc:"The AI verifies the deliverable against acceptance criteria. Score 0–100." },
    { n:"04", label:"Protocol", title:"Pay & Record", desc:"Smart contract auto-releases funds. Reputation is written onchain." },
  ];

  return (
    <main style={{ maxWidth:1100, margin:"0 auto", padding:"0 24px" }}>

      {/* Hero */}
      <section style={{ textAlign:"center", padding:"100px 0 80px" }} className="grid-bg">
        <div style={{ display:"inline-flex",alignItems:"center",gap:8,background:"rgba(29,158,117,0.1)",border:"1px solid rgba(29,158,117,0.3)",borderRadius:20,padding:"5px 16px",marginBottom:24 }}>
          <span style={{ width:6,height:6,borderRadius:"50%",background:"var(--teal)",display:"inline-block" }}/>
          <span style={{ fontFamily:"var(--mono)",fontSize:11,color:"var(--teal)",letterSpacing:".08em" }}>LIVE ON SEPOLIA TESTNET</span>
        </div>

        <h1 style={{ fontFamily:"var(--sans)",fontWeight:800,fontSize:"clamp(40px,6vw,72px)",lineHeight:1.05,color:"var(--text)",marginBottom:20 }}>
          Trust, verify, pay<br/>
          <span style={{ color:"var(--teal)" }}>— onchain.</span>
        </h1>

        <p style={{ fontSize:18,color:"var(--text-muted)",maxWidth:560,margin:"0 auto 40px",lineHeight:1.7 }}>
          The trust layer for Web3 tasks. Escrow, AI verification, and portable onchain reputation — in one protocol.
        </p>

        <div style={{ display:"flex",gap:12,justifyContent:"center",flexWrap:"wrap" }}>
          <Link href="/tasks/create">
            <button className="btn-primary" style={{ padding:"14px 32px",fontSize:15 }}>Post a Bounty</button>
          </Link>
          <Link href="/tasks">
            <button className="btn-secondary" style={{ padding:"13px 28px",fontSize:15 }}>Browse Tasks</button>
          </Link>
        </div>
      </section>

      {/* Stats */}
      <section style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:16,marginBottom:80 }}>
        {[
          { v:"Escrow", l:"Funds locked onchain" },
          { v:"AI", l:"Automated verification" },
          { v:"0% trust", l:"Required between parties" },
        ].map(({ v, l }) => (
          <div key={l} className="card" style={{ padding:"28px 24px",textAlign:"center" }}>
            <div style={{ fontFamily:"var(--mono)",fontSize:28,fontWeight:700,color:"var(--teal)",marginBottom:8 }}>{v}</div>
            <div style={{ fontSize:13,color:"var(--text-muted)" }}>{l}</div>
          </div>
        ))}
      </section>

      {/* Rôle (aperçu) */}
      {mounted && userRole && (
        <section style={{ marginBottom: 48 }}>
          <div
            className="card"
            style={{
              padding: "20px 28px",
              borderColor: "var(--teal-dim)",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 16,
              justifyContent: "space-between",
            }}
          >
            <div>
              <div style={{ fontSize: 11, color: "var(--text-dim)", textTransform: "uppercase", letterSpacing: ".08em", marginBottom: 6 }}>
                Interface sélectionnée
              </div>
              <p style={{ fontSize: 15, color: "var(--text)", fontWeight: 600 }}>
                {userRole === "admin" && "Admin — vue globale et lien Admin dans la barre."}
                {userRole === "sponsor" && "Sponsor — publiez des bounties et suivez les validations."}
                {userRole === "contributor" && "Contributeur — parcourez les tâches, acceptez, soumettez."}
                {userRole === "guest" && "Visiteur — parcours lecture seule jusqu’à connexion wallet."}
              </p>
            </div>
            <Link href="/tasks">
              <button type="button" className="btn-secondary" style={{ fontSize: 13 }}>
                Aller aux bounties
              </button>
            </Link>
          </div>
        </section>
      )}

      {/* IA — ancrage nav */}
      <section id="ia" style={{ marginBottom: 80, scrollMarginTop: 80 }}>
        <h2 style={{ fontFamily: "var(--sans)", fontWeight: 800, fontSize: 28, textAlign: "center", marginBottom: 16, color: "var(--text)" }}>
          Où intervient l’IA
        </h2>
        <p style={{ textAlign: "center", color: "var(--text-muted)", maxWidth: 640, margin: "0 auto 28px", lineHeight: 1.7, fontSize: 15 }}>
          Dès qu’un contributeur envoie un livrable, l’API appelle un modèle (Gemini / OpenAI / Anthropic selon configuration) qui note le travail
          par rapport aux critères, puis met à jour le statut de la tâche. Le détail lisible se trouve sur la page{" "}
          <strong style={{ color: "var(--text)" }}>Rapport IA</strong> pour chaque tâche (lien depuis la fiche tâche après soumission).
        </p>
        <div style={{ display: "flex", justifyContent: "center", gap: 12, flexWrap: "wrap" }}>
          <Link href="/tasks">
            <button type="button" className="btn-primary" style={{ padding: "12px 24px", fontSize: 14 }}>
              Voir les tâches
            </button>
          </Link>
        </div>
      </section>

      {/* Steps */}
      <section style={{ marginBottom:100 }}>
        <h2 style={{ fontFamily:"var(--sans)",fontWeight:800,fontSize:32,textAlign:"center",marginBottom:48,color:"var(--text)" }}>
          How It Works
        </h2>
        <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:20 }}>
          {steps.map((s, i) => (
            <div key={i} className="card" style={{ padding:"28px 24px",position:"relative",overflow:"hidden" }}>
              <div style={{ fontFamily:"var(--mono)",fontSize:11,color:"var(--text-dim)",letterSpacing:".1em",marginBottom:8 }}>{s.label}</div>
              <div style={{ fontFamily:"var(--mono)",fontSize:40,fontWeight:700,color:"rgba(29,158,117,0.12)",position:"absolute",top:12,right:16,lineHeight:1 }}>{s.n}</div>
              <div style={{ fontFamily:"var(--sans)",fontWeight:700,fontSize:18,color:"var(--text)",marginBottom:10 }}>{s.title}</div>
              <div style={{ fontSize:13,color:"var(--text-muted)",lineHeight:1.6 }}>{s.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section style={{ textAlign:"center",padding:"60px 0 100px" }}>
        <div className="card" style={{ padding:"60px 40px",maxWidth:600,margin:"0 auto",borderColor:"var(--teal-dim)" }}>
          <h3 style={{ fontFamily:"var(--sans)",fontWeight:800,fontSize:28,marginBottom:16 }}>Ready to build trust onchain?</h3>
          <p style={{ color:"var(--text-muted)",marginBottom:28,fontSize:14,lineHeight:1.7 }}>
            ProofRail is not a freelancing app.<br/>
            It's programmable trust infrastructure for the agentic economy.
          </p>
          {!account
            ? <button className="btn-primary" onClick={connect} disabled={loading} style={{ padding:"14px 36px",fontSize:15 }}>
                {loading ? "Connecting…" : "Connect Wallet to Start"}
              </button>
            : <Link href="/tasks"><button className="btn-primary" style={{ padding:"14px 36px",fontSize:15 }}>Explore Tasks →</button></Link>
          }
        </div>
      </section>
    </main>
  );
}