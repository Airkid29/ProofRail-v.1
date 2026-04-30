import { useEffect, useState } from "react";
import Link from "next/link";
import { useApp } from "../src/contexts/AppContext";
import { TasksAPI } from "../src/utils/api";
import { ethers } from "ethers";

export default function AdminDashboard() {
  const { mounted, isAdmin, account } = useApp();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);

  useEffect(() => {
    if (!mounted || !isAdmin) return;
    TasksAPI.list({ limit: 200 })
      .then((r) => setTasks(r.data || []))
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, [mounted, isAdmin]);

  if (!mounted) {
    return (
      <main style={{ maxWidth: 960, margin: "48px auto", padding: "0 24px" }}>
        <div className="shimmer" style={{ height: 120, borderRadius: 12 }} />
      </main>
    );
  }

  if (!account || !isAdmin) {
    return (
      <main style={{ maxWidth: 640, margin: "80px auto", padding: "0 24px", textAlign: "center" }}>
        <div className="card" style={{ padding: 40 }}>
          <h1 style={{ fontSize: 22, marginBottom: 12, color: "var(--text)" }}>Accès admin</h1>
          <p style={{ color: "var(--text-muted)", lineHeight: 1.6, marginBottom: 20 }}>
            Cette vue est réservée aux adresses listées dans{" "}
            <code style={{ fontFamily: "var(--mono)", fontSize: 12 }}>NEXT_PUBLIC_ADMIN_ADDRESSES</code>. Connectez un wallet autorisé.
          </p>
          <Link href="/">
            <button type="button" className="btn-primary">
              Accueil
            </button>
          </Link>
        </div>
      </main>
    );
  }

  const byStatus = tasks.reduce((acc, t) => {
    acc[t.status] = (acc[t.status] || 0) + 1;
    return acc;
  }, {});

  return (
    <main style={{ maxWidth: 1100, margin: "0 auto", padding: "40px 24px" }}>
      <h1 style={{ fontFamily: "var(--sans)", fontWeight: 800, fontSize: 32, color: "var(--text)", marginBottom: 8 }}>
        Tableau de bord admin
      </h1>
      <p style={{ color: "var(--text-muted)", marginBottom: 28, fontSize: 14 }}>
        Vue d’ensemble des tâches et statuts (lecture API). Les vérifications IA apparaissent après soumission.
      </p>

      {err && (
        <div className="card" style={{ padding: 16, marginBottom: 20, borderColor: "var(--red)", color: "var(--red)", fontSize: 14 }}>
          {err}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12, marginBottom: 32 }}>
        {Object.entries(byStatus).map(([st, n]) => (
          <div key={st} className="card" style={{ padding: 16, textAlign: "center" }}>
            <div style={{ fontFamily: "var(--mono)", fontSize: 24, fontWeight: 700, color: "var(--teal)" }}>{n}</div>
            <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", marginTop: 6 }}>{st}</div>
          </div>
        ))}
      </div>

      {loading ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="shimmer" style={{ height: 72, borderRadius: 12 }} />
          ))}
        </div>
      ) : (
        <div className="card" style={{ overflow: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "1px solid var(--border)" }}>
                <th style={{ padding: "12px 16px", color: "var(--text-muted)" }}>ID</th>
                <th style={{ padding: "12px 16px", color: "var(--text-muted)" }}>Titre</th>
                <th style={{ padding: "12px 16px", color: "var(--text-muted)" }}>Statut</th>
                <th style={{ padding: "12px 16px", color: "var(--text-muted)" }}>Récompense</th>
                <th style={{ padding: "12px 16px", color: "var(--text-muted)" }}></th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((t) => {
                const eth = t.reward_wei ? parseFloat(ethers.formatEther(t.reward_wei)).toFixed(4) : "?";
                return (
                  <tr key={t.id} style={{ borderBottom: "1px solid var(--border)" }}>
                    <td style={{ padding: "12px 16px", fontFamily: "var(--mono)", color: "var(--text-dim)" }}>#{t.id}</td>
                    <td style={{ padding: "12px 16px", color: "var(--text)", maxWidth: 320 }}>{t.title}</td>
                    <td style={{ padding: "12px 16px", fontFamily: "var(--mono)", fontSize: 11 }}>{t.status}</td>
                    <td style={{ padding: "12px 16px", fontFamily: "var(--mono)" }}>{eth} ETH</td>
                    <td style={{ padding: "12px 16px" }}>
                      <Link href={`/tasks/${t.id}`} style={{ color: "var(--teal)", fontSize: 12 }}>
                        Ouvrir
                      </Link>
                      {" · "}
                      <Link href={`/tasks/${t.id}/verify`} style={{ color: "var(--teal)", fontSize: 12 }}>
                        IA
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
