const projectUrl = "https://bwuznpzbpqvwnqhctyrw.supabase.co";
const projectPublishableKey = "sb_publishable_ni8UNKdZO3UgvgLNsGhKsg_fqIrFrgl";

export function supabasePublicConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || projectUrl;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    (url === projectUrl ? projectPublishableKey : undefined);
  if (!key) throw new Error("Set the publishable key for this Supabase URL.");
  return { url, key };
}
