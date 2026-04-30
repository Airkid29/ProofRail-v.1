import Link from "next/link";
import { useState, useEffect } from "react";
import { useSession, signOut } from "next-auth/react";
import { useContract } from "../hooks/useContract";
import { useApp } from "../contexts/AppContext";

const ROLE_LABELS = {
  guest: "Visiteur",
  contributor: "Contributeur",
  sponsor: "Sponsor",
  admin: "Admin",
};

export default function Navbar() {
  const { data: session } = useSession();
  const { account, connect, loading, chainId, switchToSepolia } = useContract();
  const { theme, toggleTheme, rawUserRole, setUserRole, setAccountInfo, isAdmin, mounted } = useApp();
  const [copied, setCopied] = useState(false);
  const short = account ? `${account.slice(0, 6)}…${account.slice(-4)}` : null;

  useEffect(() => {
    setAccountInfo(account || null);
  }, [account, setAccountInfo]);

  return (
    <nav
      style={{
        position: "sticky",
        top: 0,
        zIndex: 100,
        borderBottom: "1px solid var(--border)",
        background: "var(--nav-bg)",
        backdropFilter: "blur(16px)",
        padding: "0 24px",
        minHeight: 60,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: 12,
      }}
    >
      <Link href="/" style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: 10 }}>
        <div
          style={{
            width: 28,
            height: 28,
            background: "var(--teal)",
            borderRadius: 6,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "var(--mono)",
            fontWeight: 700,
            color: "#fff",
            fontSize: 13,
          }}
        >
          PR
        </div>
        <span style={{ fontFamily: "var(--sans)", fontWeight: 800, fontSize: 18, color: "var(--text)" }}>
          Proof<span style={{ color: "var(--teal)" }}>Rail</span>
        </span>
      </Link>

      <div style={{ display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap" }}>
        {[
          { href: "/tasks", label: "Bounties" },
          { href: "/tasks/create", label: "Publier" },
          { href: "/#ia", label: "Vérification IA" },
        ].map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            style={{
              fontFamily: "var(--sans)",
              fontWeight: 600,
              fontSize: 12,
              color: "var(--text-muted)",
              textDecoration: "none",
              letterSpacing: ".06em",
              textTransform: "uppercase",
            }}
          >
            {label}
          </Link>
        ))}
        {mounted && isAdmin && (
          <Link
            href="/admin"
            style={{
              fontFamily: "var(--sans)",
              fontWeight: 700,
              fontSize: 12,
              color: "var(--gold)",
              textDecoration: "none",
              letterSpacing: ".06em",
              textTransform: "uppercase",
            }}
          >
            Admin
          </Link>
        )}
      </div>

      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        {mounted && account && !isAdmin && (
          <select
            className="input"
            value={["guest", "contributor", "sponsor"].includes(rawUserRole) ? rawUserRole : "contributor"}
            onChange={(e) => setUserRole(e.target.value)}
            title="Interface adaptée au rôle"
            style={{
              width: "auto",
              minWidth: 140,
              padding: "6px 10px",
              fontSize: 12,
              maxWidth: 160,
            }}
          >
            {["guest", "contributor", "sponsor"].map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        )}
        {mounted && account && isAdmin && (
          <span
            style={{
              fontFamily: "var(--mono)",
              fontSize: 11,
              color: "var(--gold)",
              padding: "6px 10px",
              border: "1px solid var(--border)",
              borderRadius: 8,
            }}
          >
            {ROLE_LABELS.admin}
          </span>
        )}

        <button
          type="button"
          className="btn-ghost"
          onClick={toggleTheme}
          style={{ padding: "7px 12px", fontSize: 12 }}
          title={theme === "dark" ? "Mode clair" : "Mode sombre"}
        >
          {theme === "dark" ? "Clair" : "Sombre"}
        </button>

        {account && chainId !== 11155111 && (
          <button
            className="btn-ghost"
            onClick={switchToSepolia}
            style={{ fontSize: 12, padding: "6px 12px", color: "var(--gold)" }}
          >
            Sepolia
          </button>
        )}

        {!session ? (
          <div style={{ display: "flex", gap: 8 }}>
            <Link href="/login">
              <button className="btn-ghost" style={{ padding: "7px 18px", fontSize: 13 }}>
                Connexion
              </button>
            </Link>
            <Link href="/signup">
              <button className="btn-primary" style={{ padding: "7px 18px", fontSize: 13 }}>
                S'inscrire
              </button>
            </Link>
          </div>
        ) : (
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
              {session.user.userType === "sponsor" ? "🎯 Sponsor" : "✓ Contributor"}
            </span>
            <Link href={`/profile/${session.user.email}`}>
              <button type="button" className="btn-ghost" style={{ padding: "7px 12px", fontSize: 12 }}>
                {session.user.email?.split("@")[0] || "Profil"}
              </button>
            </Link>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => signOut()}
              style={{ padding: "7px 12px", fontSize: 12, color: "var(--gold)" }}
            >
              Déconnexion
            </button>
          </div>
        )}

        {!account ? (
          !session && (
            <button className="btn-primary" onClick={connect} disabled={loading} style={{ padding: "7px 18px", fontSize: 13 }}>
              {loading ? "Connexion…" : "Connecter le wallet"}
            </button>
          )
        ) : (
          <>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                navigator.clipboard.writeText(account);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              style={{ fontFamily: "var(--mono)", fontSize: 12, display: "flex", alignItems: "center", gap: 8 }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: "var(--teal)",
                  display: "inline-block",
                }}
              />
              {copied ? "Copié" : short}
            </button>
            <Link href={`/profile/${account}`}>
              <button type="button" className="btn-ghost" style={{ padding: "7px 12px", fontSize: 12 }}>
                Profil Wallet
              </button>
            </Link>
          </>
        )}
      </div>
    </nav>
  );
}
