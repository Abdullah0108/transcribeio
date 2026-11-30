"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight } from "lucide-react";

export function CheckoutButton() {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const router = useRouter();
  return <><button className="site-button site-button-dark" disabled={busy} onClick={async()=>{
    setBusy(true); setError("");
    try { const response = await fetch("/api/checkout",{method:"POST"}); const data = await response.json(); if(response.status===401){router.push("/signup");return;} if(!response.ok || !data.url) throw new Error(data.error || "Checkout unavailable"); if(data.url.startsWith("/")) router.push(data.url); else window.location.href=data.url; }
    catch(e){setError(e instanceof Error?e.message:"Checkout unavailable");setBusy(false);}
  }} type="button">{busy?"Opening checkout...":"Get lifetime access"}<ArrowUpRight size={18}/></button>{error&&<p role="alert" className="form-error">{error}</p>}</>;
}
