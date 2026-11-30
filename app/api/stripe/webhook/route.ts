import Stripe from "stripe";
import { supabaseAdmin } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const secret = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!secret || !webhookSecret || !signature) return new Response("Webhook unavailable", { status: 400 });
  const stripe = new Stripe(secret);
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await request.text(), signature, webhookSecret);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const session = event.data.object as Stripe.Checkout.Session;
    const userId = session.client_reference_id;
    if (session.payment_status === "paid" && userId && session.metadata?.user_id === userId) {
      const { error } = await supabaseAdmin().from("profiles").update({
        lifetime_access: true,
        stripe_customer_id: typeof session.customer === "string" ? session.customer : null,
        purchased_at: new Date().toISOString(),
      }).eq("id", userId);
      if (error) return new Response("Database update failed", { status: 500 });
    }
  }
  return new Response("ok");
}
