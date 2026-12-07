"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";

export default function RegisterPage() {
  const [name,setName]=useState("");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [message,setMessage]=useState("");
  const [verificationUrl,setVerificationUrl]=useState("");
  const [busy,setBusy]=useState(false);
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(""); setVerificationUrl("");
    try {
      const response=await fetch("/api/auth/register",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,email,password})});
      const result=await response.json();
      if(!response.ok){setMessage(result.error||"Registration failed.");return;}
      setMessage(result.message||"Account created.");
      if(result.verificationUrl)setVerificationUrl(result.verificationUrl);
    } catch { setMessage("Could not reach the application server."); }
    finally { setBusy(false); }
  }
  return <main className="center-screen"><section className="login-card">
    <div className="eyebrow">COMPANY WORKSPACE</div><h1>Create account</h1>
    <p className="muted">Use at least 12 characters for your password.</p>
    <form onSubmit={submit}>
      <label htmlFor="name">Name</label><input id="name" value={name} onChange={e=>setName(e.target.value)} maxLength={100}/>
      <label htmlFor="email">Email</label><input id="email" type="email" required value={email} onChange={e=>setEmail(e.target.value)}/>
      <label htmlFor="password">Password</label><input id="password" type="password" minLength={12} maxLength={256} required value={password} onChange={e=>setPassword(e.target.value)}/>
      {message&&<p role="status" className="notice">{message}</p>}
      {verificationUrl&&<p><a href={verificationUrl}>Verify email address</a></p>}
      <button type="submit" disabled={busy}>{busy?"Creating…":"Create account"}</button>
    </form>
    <p className="footnote"><Link href="/">Return to sign in</Link></p>
  </section></main>;
}
