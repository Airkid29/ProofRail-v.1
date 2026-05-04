import { useEffect } from "react";
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/router";
import Link from "next/link";
import { TasksAPI } from "../src/utils/api";
import { useState } from "react";

export default function Dashboard() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [stats, setStats] = useState({ tasksCreated: 0, tasksAccepted: 0, earnings: "0" });
  const [loading, setLoading] = useState(true);

  // Redirect if not authenticated
  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    }
  }, [status, router]);

  // Load user stats
  useEffect(() => {
    if (session?.user?.id) {
      // TODO: Fetch user-specific stats from backend
      setLoading(false);
    }
  }, [session]);

  if (status === "loading") {
    return (
      <main style={{ maxWidth: 1100, margin: "0 auto", padding: "60px 24px" }}>
        <div className="spinner" style={{ margin: "0 auto" }}></div>
      </main>
    );
  }

  if (!session) return null;

  const userRole = session.user?.userType || "contributor";

  return (
    <main style={{ maxWidth: 1100, margin: "0 auto", padding: "40px 24px" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 48 }}>
        <div>
          <h1 style={{ fontFamily: "var(--sans)", fontWeight: 800, fontSize: 36, color: "var(--text)", marginBottom: 8 }}>
            Welcome, {session.user.email.split("@")[0]}
          </h1>
          <p style={{ color: "var(--text-muted)", fontSize: 14 }}>
            You're logged in as a <strong>{userRole === "sponsor" ? "Sponsor" : "Contributor"}</strong>
          </p>
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          <button className="btn-tertiary" onClick={() => signOut()} style={{ padding: "10px 20px", background: "transparent", border: "1px solid var(--border)", color: "var(--text-muted)" }}>
            Logout
          </button>
        </div>
      </div>

      {/* Quick Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 16, marginBottom: 48 }}>
        <div className="card" style={{ padding: "24px", textAlign: "center" }}>
          <div style={{ fontFamily: "var(--mono)", fontSize: 28, fontWeight: 700, color: "var(--teal)", marginBottom: 8 }}>
            {stats.tasksCreated}
          </div>
          <div style={{ fontSize: 13, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: ".08em" }}>
            {userRole === "sponsor" ? "Tasks Posted" : "Tasks Completed"}
          </div>
        </div>

        <div className="card" style={{ padding: "24px", textAlign: "center" }}>
          <div style={{ fontFamily: "var(--mono)", fontSize: 28, fontWeight: 700, color: "var(--gold)", marginBottom: 8 }}>
            {stats.earnings}
          </div>
          <div style={{ fontSize: 13, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: ".08em" }}>
            ETH Earned
          </div>
        </div>

        <div className="card" style={{ padding: "24px", textAlign: "center" }}>
          <div style={{ fontFamily: "var(--mono)", fontSize: 28, fontWeight: 700, color: "var(--blue)", marginBottom: 8 }}>
            ⭐
          </div>
          <div style={{ fontSize: 13, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: ".08em" }}>
            Reputation
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16, marginBottom: 48 }}>
        {userRole === "sponsor" && (
          <div className="card" style={{ padding: "28px", textAlign: "center" }}>
            <h3 style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 18, marginBottom: 12, color: "var(--text)" }}>
              Create Bounty
            </h3>
            <p style={{ color: "var(--text-muted)", fontSize: 13, marginBottom: 16, lineHeight: 1.6 }}>
              Post a new task and lock your ETH in escrow. Only released when AI verifies completion.
            </p>
            <Link href="/tasks/create">
              <button className="btn-primary" style={{ width: "100%" }}>
                Post New Task
              </button>
            </Link>
          </div>
        )}

        {userRole === "contributor" && (
          <div className="card" style={{ padding: "28px", textAlign: "center" }}>
            <h3 style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 18, marginBottom: 12, color: "var(--text)" }}>
              Find Work
            </h3>
            <p style={{ color: "var(--text-muted)", fontSize: 13, marginBottom: 16, lineHeight: 1.6 }}>
              Browse available bounties, accept tasks, and earn ETH by delivering quality work.
            </p>
            <Link href="/tasks">
              <button className="btn-primary" style={{ width: "100%" }}>
                Browse Bounties
              </button>
            </Link>
          </div>
        )}

        <div className="card" style={{ padding: "28px", textAlign: "center" }}>
          <h3 style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 18, marginBottom: 12, color: "var(--text)" }}>
            Your Profile
          </h3>
          <p style={{ color: "var(--text-muted)", fontSize: 13, marginBottom: 16, lineHeight: 1.6 }}>
            View your onchain reputation, completed tasks, and earnings history.
          </p>
          <Link href={`/profile/${session.user.walletAddress || session.user.email}`}>
            <button className="btn-secondary" style={{ width: "100%" }}>
              View Profile
            </button>
          </Link>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="card" style={{ padding: "28px" }}>
        <h2 style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 20, marginBottom: 20, color: "var(--text)" }}>
          Recent Activity
        </h2>
        <p style={{ color: "var(--text-muted)", textAlign: "center", padding: "40px 0" }}>
          No recent activity yet.
        </p>
      </div>
    </main>
  );
}
