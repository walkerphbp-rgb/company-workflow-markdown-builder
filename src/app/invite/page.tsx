"use client";

import { useEffect,useState } from "react";
import Link from "next/link";

export default function InvitePage() {
  const [message,setMessage]=useState("Checking invitation…");
  const [token,setToken]=useState("");
  const [busy,setBusy]=useState(false);
  useEffect(()=>{const value=window.location.hash.startsWith("#token=")?decodeURIComponent(window.location.hash.slice(7)):"";setToken(value);setMessage(value?"Invitation ready. Sign in with the invited email, then accept it.":"Invitation token is missing.");},[]);
  async function accept() {
    setBusy(true);
    try {
      const response=await fetch("/api/invitations/accept",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token})});
      const result=await response.json();
      setMessage(response.ok?"Invitation accepted. You now have access to the company.":result.error||"Could not accept invitation.");
      if(response.ok){window.history.replaceState(null,"",window.location.pathname);}
    } catch {setMessage("Could not reach the application server.");}
    finally {setBusy(false);}
  }
  return <main className="center-screen"><section className="login-card">
    <div className="eyebrow">COMPANY WORKSPACE</div><h1>Company invitation</h1><p role="status" className="muted">{message}</p>
    {token&&<button onClick={accept} disabled={busy}>{busy?"Accepting…":"Accept invitation"}</button>}
    <p className="footnote"><Link href="/">Sign in</Link></p>
  </section></main>;
}
