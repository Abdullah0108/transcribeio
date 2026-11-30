import { AudioCombiner } from "@/components/audio-combiner";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";

export const instant = false;
export default async function CombinePage() {
  const client = await supabaseServer();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await client.from("profiles").select("lifetime_access").eq("id", user.id).single();
  if (!profile?.lifetime_access) redirect("/pricing");
  return <AudioCombiner />;
}
