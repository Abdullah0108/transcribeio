import { createClient } from "@supabase/supabase-js";
import { supabasePublicConfig } from "./config";

export function supabaseAdmin() {
  const { url } = supabasePublicConfig();
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("Supabase admin access is not configured.");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}
