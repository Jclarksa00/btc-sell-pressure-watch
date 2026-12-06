// Supabase Edge Function: stripe-webhook (OPTIONAL: only if you sell token packs)
// Stripe calls this after a Payment Link checkout. It credits the pack's tokens to the buyer once.
// Tokens are play money only. Check Stripe's restricted-business rules before selling packs.
import Stripe from "npm:stripe@14";
import { createClient } from "npm:@supabase/supabase-js@2";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!);
// Map each Stripe Payment Link id (plink_...) to the tokens it grants, e.g. {"plink_123":1000,"plink_456":6000}
const PACKS: Record<string, number> = JSON.parse(Deno.env.get("PACK_TOKENS") ?? "{}");

Deno.serve(async (req) => {
  const sig = req.headers.get("stripe-signature");
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, sig!, Deno.env.get("STRIPE_WEBHOOK_SECRET")!);
  } catch {
    return new Response("bad signature", { status: 400 });
  }
  if (event.type === "checkout.session.completed") {
    const s = event.data.object as Stripe.Checkout.Session;
    const user = s.client_reference_id;
    const link = typeof s.payment_link === "string" ? s.payment_link : s.payment_link?.id;
    const tokens = link ? PACKS[link] ?? 0 : 0;
    if (user && tokens > 0 && s.payment_status === "paid") {
      const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
      const { error } = await sb.rpc("credit_purchase", { p_user: user, p_tokens: tokens, p_session: s.id, p_cents: s.amount_total ?? 0 });
      if (error) return new Response(error.message, { status: 500 });
    }
  }
  return new Response("ok");
});
