"use client";
import { useRouter } from "next/navigation";
import { Trash2, LogOut } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/browser";
export function SignOutButton(){const router=useRouter();return <button className="profile-icon-button" title="Log out" onClick={async()=>{await supabaseBrowser().auth.signOut();router.push("/");router.refresh();}}><LogOut size={17}/><span>Log out</span></button>}
export function DeleteTranscriptButton({id}:{id:string}){const router=useRouter();return <button className="profile-icon-button" title="Delete transcript" aria-label="Delete transcript" onClick={async()=>{if(!confirm("Delete this transcript permanently?"))return;const response=await fetch(`/api/transcripts/${id}`,{method:"DELETE"});if(response.ok)router.refresh();}}><Trash2 size={17}/></button>}
