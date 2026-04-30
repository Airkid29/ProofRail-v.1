import { useState, useEffect } from "react";
import Link from "next/link";
import { TasksAPI } from "../../src/utils/api";
import { ethers } from "ethers";

const STATUS_MAP = {
  open:          { label:"Ouverte",         cls:"badge-open" },
  inprogress:    { label:"En cours",  cls:"badge-inprogress" },
  submitted:     { label:"Soumise (IA)",    cls:"badge-submitted" },
  validated:     { label:"Validée",    cls:"badge-validated" },
  rejected:      { label:"Refusée",     cls:"badge-rejected" },
  needs_revision:{ label:"Révision",     cls:"badge-revision" },
};

export default function TasksList() {
  const [tasks,    setTasks]   = useState([]);
  const [loading,  setLoading] = useState(true);
  const [filter,   setFilter]  = useState("all");

  useEffect(() => {
    TasksAPI.list()
      .then(r => setTasks(r.data || []))
      .catch(() => setTasks([]))
      .finally(() => setLoading(false));
  }, []);

  const categories = ["all", ...new Set(tasks.map(t => t.category))];
  const filtered = filter === "all" ? tasks : tasks.filter(t => t.category === filter);

  return (
    <main style={{ maxWidth:1100, margin:"0 auto", padding:"40px 24px" }}>

      <div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-end",marginBottom:32 }}>
        <div>
          <h1 style={{ fontFamily:"var(--sans)",fontWeight:800,fontSize:36,color:"var(--text)" }}>Open Bounties</h1>
          <p style={{ color:"var(--text-muted)",marginTop:6,fontSize:14 }}>{tasks.length} tasks available</p>
        </div>
        <Link href="/tasks/create">
          <button className="btn-primary">+ Post Bounty</button>
        </Link>
      </div>

      {/* Filters */}
      <div style={{ display:"flex",gap:8,marginBottom:28,flexWrap:"wrap" }}>
        {categories.map(c => (
          <button key={c} onClick={() => setFilter(c)}
            className={filter === c ? "btn-primary" : "btn-ghost"}
            style={{ padding:"6px 16px",fontSize:12,textTransform:"capitalize" }}>
            {c}
          </button>
        ))}
      </div>

      {loading && (
        <div style={{ display:"flex",gap:16,flexDirection:"column" }}>
          {[1,2,3].map(i => <div key={i} className="shimmer" style={{ height:100,borderRadius:12 }}/>)}
        </div>
      )}

      {!loading && filtered.length === 0 && (
        <div className="card" style={{ padding:60,textAlign:"center" }}>
          <p style={{ color:"var(--text-muted)",fontSize:16 }}>No tasks yet.</p>
          <Link href="/tasks/create"><button className="btn-primary" style={{ marginTop:20 }}>Post the first one</button></Link>
        </div>
      )}

      <div style={{ display:"flex",flexDirection:"column",gap:12 }}>
        {filtered.map(task => {
          const st  = STATUS_MAP[task.status] || STATUS_MAP.open;
          const eth = task.reward_wei ? parseFloat(ethers.formatEther(task.reward_wei)).toFixed(4) : "?";
          const dl  = new Date(task.deadline * 1000).toLocaleDateString();
          return (
            <Link key={task.id} href={`/tasks/${task.id}`} style={{ textDecoration:"none" }}>
              <div className="card" style={{ padding:"20px 24px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:16,cursor:"pointer" }}>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ display:"flex",alignItems:"center",gap:10,marginBottom:6 }}>
                    <span className={`badge ${st.cls}`}>{st.label}</span>
                    <span style={{ fontFamily:"var(--mono)",fontSize:10,color:"var(--text-dim)",textTransform:"uppercase" }}>{task.category}</span>
                  </div>
                  <h3 style={{ fontFamily:"var(--sans)",fontWeight:700,fontSize:17,color:"var(--text)",marginBottom:4,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap" }}>{task.title}</h3>
                  <p style={{ fontSize:12,color:"var(--text-muted)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap" }}>{task.description}</p>
                </div>
                <div style={{ textAlign:"right",flexShrink:0 }}>
                  <div style={{ fontFamily:"var(--mono)",fontSize:20,fontWeight:700,color:"var(--teal)" }}>{eth} ETH</div>
                  <div style={{ fontFamily:"var(--mono)",fontSize:11,color:"var(--text-dim)",marginTop:4 }}>Deadline {dl}</div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </main>
  );
}