import Stripe from "stripe";
import { supabaseServer } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Please sign in first." }, { status: 401 });
  const { data: profile } = await supabase.from("profiles").select("lifetime_access").eq("id", user.id).single();
  if (profile?.lifetime_access) return Response.json({ url: "/studio" });
  if (!process.env.STRIPE_SECRET_KEY) return Response.json({ error: "Checkout is not configured yet." }, { status: 503 });
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const origin = new URL(request.url).origin;
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: user.email,
    client_reference_id: user.id,
    metadata: { user_id: user.id },
    line_items: [{ price_data: {
      currency: "usd",
      unit_amount: 4900,
      product_data: { name: "Transcribeio Lifetime Access", description: "One-time purchase for lifetime access to Transcribeio." },
    }, quantity: 1 }],
    success_url: `${origin}/profile?checkout=success`,
    cancel_url: `${origin}/pricing?checkout=cancelled`,
  });
  return Response.json({ url: session.url });
}
