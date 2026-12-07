"use client";

import { FormEvent, useEffect, useState } from "react";

type User = {
  id: string;
  name: string;
  email: string;
  emailVerification: boolean;
};

export default function HomePage() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function refreshSession() {
    try {
      const response = await fetch("/api/auth/me", { cache: "no-store" });
      if (!response.ok) {
        setUser(null);
        return;
      }
      const result = await response.json();
      setUser(result.user as User);
    } catch {
      setUser(null);
      setError("Could not reach the application server.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshSession();
  }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? "Sign-in failed.");
        return;
      }
      setPassword("");
      await refreshSession();
    } catch {
      setError("Could not reach the application server.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <main className="center-screen"><p className="muted">Loading workspace…</p></main>;
  }

  if (!user) {
    return (
      <main className="center-screen">
        <section className="login-card">
          <div className="eyebrow">COMPANY WORKSPACE</div>
          <h1>Sign in</h1>
          <p className="muted">Access your company workspace.</p>
          <form onSubmit={signIn}>
            <label htmlFor="email">Email</label>
            <input id="email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
            <label htmlFor="password">Password</label>
            <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
            {error && <p className="error" role="alert">{error}</p>}
            <button type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
          </form>
          <p className="footnote">Accounts are managed through the configured Appwrite project.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="workspace">
      <header className="topbar">
        <div>
          <div className="eyebrow">COMPANY WORKSPACE</div>
          <strong>Workspace</strong>
        </div>
        <button className="secondary" onClick={signOut} disabled={busy}>Sign out</button>
      </header>
      <section className="welcome">
        <p className="eyebrow">YOUR ACCOUNT</p>
        <h1>Welcome{user.name ? `, ${user.name}` : ""}</h1>
        <p className="muted">{user.email}</p>
        {!user.emailVerification && <p className="notice">Your email address is not verified. Invitation acceptance will require a verified email.</p>}
      </section>
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Company profile</h2>
            <p className="muted">Your company workspace will appear here.</p>
          </div>
          <span className="status">Database setup pending</span>
        </div>
        <div className="empty-state">
          <div className="empty-icon">+</div>
          <h3>Company records are not connected yet</h3>
          <p>The sign-in foundation is ready for configuration. Company creation and profile storage will be enabled after the Appwrite TablesDB database and permissions are configured.</p>
        </div>
      </section>
      <footer className="footer">Phase 1 foundation · Company profiles only</footer>
    </main>
  );
}
