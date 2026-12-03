import { supabaseServer } from "@/lib/supabase/server";
import type { TranscriptSegment } from "@/types/transcription";
import { authEnabled } from "@/lib/supabase/config";

function validSegments(value: unknown): value is TranscriptSegment[] {
  return Array.isArray(value) && value.length <= 20000 && value.every((s) =>
    s && typeof s.id === "string" && typeof s.text === "string" && s.text.length <= 5000 &&
    typeof s.start === "number" && Number.isFinite(s.start) && s.start >= 0 &&
    typeof s.end === "number" && Number.isFinite(s.end) && s.end >= s.start,
  );
}

export async function POST(request: Request) {
  if (!authEnabled) return Response.json({ error: "Account saving is disabled." }, { status: 503 });
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { data: profile } = await supabase.from("profiles").select("lifetime_access").eq("id", user.id).single();
  if (!profile?.lifetime_access) return Response.json({ error: "Lifetime access required" }, { status: 403 });
  let body: { id?: unknown; title?: unknown; segments?: unknown; timeOffset?: unknown };
  try { body = await request.json(); } catch { return Response.json({ error: "Invalid JSON" }, { status: 400 }); }
  if (typeof body.title !== "string" || !body.title.trim() || body.title.length > 200 ||
      !validSegments(body.segments) || typeof body.timeOffset !== "number" ||
      !Number.isFinite(body.timeOffset) || body.timeOffset < 0 || body.timeOffset > 864000) {
    return Response.json({ error: "Invalid transcript" }, { status: 400 });
  }
  const record = { title: body.title.trim(), segments: body.segments, time_offset: body.timeOffset, updated_at: new Date().toISOString() };
  const query = typeof body.id === "string"
    ? supabase.from("transcripts").update(record).eq("id", body.id).eq("user_id", user.id)
    : supabase.from("transcripts").insert({ ...record, user_id: user.id });
  const { data, error } = await query.select("id").single();
  if (error) return Response.json({ error: "Could not save transcript" }, { status: 500 });
  return Response.json({ id: data.id });
}
