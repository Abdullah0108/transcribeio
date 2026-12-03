import { supabaseServer } from "@/lib/supabase/server";
import { authEnabled } from "@/lib/supabase/config";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (!authEnabled) return Response.json({ error: "Account saving is disabled." }, { status: 503 });
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const { data } = await supabase.from("transcripts").select("id,title,segments,time_offset").eq("id", id).eq("user_id", user.id).single();
  return data ? Response.json(data) : Response.json({ error: "Not found" }, { status: 404 });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (!authEnabled) return Response.json({ error: "Account saving is disabled." }, { status: 503 });
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const { error } = await supabase.from("transcripts").delete().eq("id", id).eq("user_id", user.id);
  return error ? Response.json({ error: "Could not delete transcript" }, { status: 500 }) : new Response(null, { status: 204 });
}
