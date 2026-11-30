"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";

export function AuthForm({mode}:{mode:"login"|"signup"}){
  const [email,setEmail]=useState("");const [password,setPassword]=useState("");const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");const router=useRouter();
  async function submit(event:React.FormEvent){event.preventDefault();setBusy(true);setMessage("");try{const client=supabaseBrowser();const result=mode==="signup"?await client.auth.signUp({email,password,options:{emailRedirectTo:`${window.location.origin}/auth/callback`}}):await client.auth.signInWithPassword({email,password});if(result.error)throw result.error;if(mode==="signup"&&!result.data.session){setMessage("Check your email to confirm your account, then sign in.");return;}router.push("/profile");router.refresh();}catch(error){setMessage(error instanceof Error?error.message:"Something went wrong.");}finally{setBusy(false);}}
  return <form className="auth-form" onSubmit={submit}><label>Email address<input autoComplete="email" required type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<input autoComplete={mode==="signup"?"new-password":"current-password"} minLength={8} required type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label><button className="site-button site-button-dark" disabled={busy} type="submit">{busy?"Please wait...":mode==="signup"?"Create account":"Log in"}</button>{message&&<p className="form-message" role="status">{message}</p>}<p>{mode==="signup"?"Already have an account?":"New to Transcribeio?"} <Link href={mode==="signup"?"/login":"/signup"}>{mode==="signup"?"Log in":"Create an account"}</Link></p></form>;
}
