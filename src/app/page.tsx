"use client";

import { FormEvent, useEffect, useState } from "react";

type User = { id: string; name: string; email: string; emailVerification: boolean };
type Company = { id: string; name: string; description: string | null; industry: string | null; createdAt: string; updatedAt: string };
type Fields = { name: string; description: string; industry: string };
const empty: Fields = { name: "", description: "", industry: "" };

export default function HomePage() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companyLoading, setCompanyLoading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fields, setFields] = useState<Fields>(empty);
  const [formError, setFormError] = useState("");

  async function loadCompanies() {
    setCompanyLoading(true);
    try {
      const response = await fetch("/api/companies", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) { setFormError(result.error ?? "Could not load company profiles."); return; }
      setCompanies(result.companies as Company[]);
      setFormError("");
    } catch { setFormError("Could not reach company storage."); }
    finally { setCompanyLoading(false); }
  }

  async function refreshSession() {
    try {
      const response = await fetch("/api/auth/me", { cache: "no-store" });
      if (!response.ok) { setUser(null); return; }
      const result = await response.json();
      setUser(result.user as User);
    } catch { setUser(null); setError("Could not reach the application server."); }
    finally { setLoading(false); }
  }

  useEffect(() => { void refreshSession(); }, []);
  useEffect(() => { if (user) void loadCompanies(); }, [user]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const result = await response.json();
      if (!response.ok) { setError(result.error ?? "Sign-in failed."); return; }
      setPassword(""); await refreshSession();
    } catch { setError("Could not reach the application server."); }
    finally { setBusy(false); }
  }

  async function signOut() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null); setCompanies([]); setEditingId(null); setFields(empty);
    } finally { setBusy(false); }
  }

  function startCreate() { setEditingId(null); setFields(empty); setFormError(""); }
  function startEdit(company: Company) {
    setEditingId(company.id);
    setFields({ name: company.name, description: company.description ?? "", industry: company.industry ?? "" });
    setFormError("");
  }

  async function saveCompany(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setFormError("");
    try {
      const response = await fetch(
        editingId ? `/api/companies/${encodeURIComponent(editingId)}` : "/api/companies",
        { method: editingId ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(fields) }
      );
      const result = await response.json();
      if (!response.ok) { setFormError(result.error ?? "Could not save company profile."); return; }
      await loadCompanies(); setEditingId(null); setFields(empty);
    } catch { setFormError("Could not reach company storage."); }
    finally { setBusy(false); }
  }

  if (loading) return <main className="center-screen"><p className="muted">Loading workspace…</p></main>;

  if (!user) return (
    <main className="center-screen">
      <section className="login-card">
        <div className="eyebrow">COMPANY WORKSPACE</div><h1>Sign in</h1>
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

  return (
    <main className="workspace">
      <header className="topbar">
        <div><div className="eyebrow">COMPANY WORKSPACE</div><strong>Workspace</strong></div>
        <button className="secondary" onClick={signOut} disabled={busy}>Sign out</button>
      </header>
      <section className="welcome">
        <p className="eyebrow">YOUR ACCOUNT</p><h1>Welcome{user.name ? `, ${user.name}` : ""}</h1>
        <p className="muted">{user.email}</p>
        {!user.emailVerification && <p className="notice">Your email address is not verified. Invitation acceptance will require a verified email.</p>}
      </section>
      <section className="panel">
        <div className="panel-heading">
          <div><h2>Company profiles</h2><p className="muted">Create and maintain your company details.</p></div>
          <button onClick={startCreate}>New company</button>
        </div>
        <form className="company-form" onSubmit={saveCompany}>
          <h3>{editingId ? "Edit company profile" : "Create company profile"}</h3>
          <label htmlFor="company-name">Company name</label>
          <input id="company-name" required maxLength={120} value={fields.name} onChange={(event) => setFields({ ...fields, name: event.target.value })} placeholder="e.g. Acme Limited" />
          <label htmlFor="company-industry">Industry (optional)</label>
          <input id="company-industry" maxLength={100} value={fields.industry} onChange={(event) => setFields({ ...fields, industry: event.target.value })} placeholder="e.g. Manufacturing" />
          <label htmlFor="company-description">Description (optional)</label>
          <textarea id="company-description" maxLength={2000} rows={4} value={fields.description} onChange={(event) => setFields({ ...fields, description: event.target.value })} placeholder="A short description of the company" />
          {formError && <p className="error" role="alert">{formError}</p>}
          <div className="form-actions">
            <button type="submit" disabled={busy}>{busy ? "Saving…" : editingId ? "Save changes" : "Create company"}</button>
            {editingId && <button type="button" className="secondary" onClick={startCreate} disabled={busy}>Cancel</button>}
          </div>
        </form>
        <div className="company-list-heading">
          <h3>Your companies</h3>
          <button type="button" className="secondary compact" onClick={() => void loadCompanies()} disabled={companyLoading}>Refresh</button>
        </div>
        {companyLoading ? <p className="muted">Loading company profiles…</p> : companies.length === 0 ? (
          <div className="empty-state"><div className="empty-icon">+</div><h3>No company profiles yet</h3><p>Create your first company profile using the form above.</p></div>
        ) : (
          <div className="company-list">
            {companies.map((company) => (
              <article className="company-card" key={company.id}>
                <div><h3>{company.name}</h3>
                  {company.industry && <p className="company-industry">{company.industry}</p>}
                  {company.description && <p className="muted company-description">{company.description}</p>}
                  <p className="company-date">Updated {new Date(company.updatedAt).toLocaleDateString()}</p>
                </div>
                <button type="button" className="secondary compact" onClick={() => startEdit(company)}>Edit</button>
              </article>
            ))}
          </div>
        )}
      </section>
      <footer className="footer">Phase 1 · Company profiles</footer>
    </main>
  );
}
