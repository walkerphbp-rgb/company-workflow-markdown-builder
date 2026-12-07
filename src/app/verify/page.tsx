"use client";

import { useEffect,useState } from "react";
import Link from "next/link";

export default function VerifyPage() {
  const [message,setMessage]=useState("Checking verification link…");
  useEffect(()=>{
    const token=window.location.hash.startsWith("#token=")?decodeURIComponent(window.location.hash.slice(7)):"";
    window.history.replaceState(null,"",window.location.pathname);
    if(!token){setMessage("Verification token is missing.");return;}
    void fetch("/api/auth/verify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token})})
      .then(async response=>{const result=await response.json();setMessage(response.ok?result.message:result.error||"Verification failed.");})
      .catch(()=>setMessage("Could not reach the application server."));
  },[]);
  return <main className="center-screen"><section className="login-card">
    <div className="eyebrow">COMPANY WORKSPACE</div><h1>Email verification</h1>
    <p role="status" className="muted">{message}</p>
    <p className="footnote"><Link href="/">Return to sign in</Link></p>
  </section></main>;
}
