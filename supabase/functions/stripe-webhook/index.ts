// ShahiTop: Stripe webhook. Records payments and keeps subscriptions in sync.
// Secrets: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_PRICE_SOLO, STRIPE_PRICE_TEAM.
// Checkout must pass client_reference_id = the ShahiTop user id, and subscription_data.metadata.user_id = the same id.
// Deploy with: supabase functions deploy stripe-webhook --no-verify-jwt
import Stripe from "https://esm.sh/stripe@14.25.0?target=deno";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", { apiVersion: "2024-06-20", httpClient: Stripe.createFetchHttpClient() });
const crypto = Stripe.createSubtleCryptoProvider();
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const planOf = (price?: string | null) => price && price === Deno.env.get("STRIPE_PRICE_TEAM") ? "team" : price && price === Deno.env.get("STRIPE_PRICE_SOLO") ? "solo" : null;
const mapStatus = (s: string) => (["active", "trialing", "past_due"].includes(s) ? s : "canceled");

// A payment is matched to an account only by the Stripe customer id saved at checkout, or by the ShahiTop user id that
// checkout attached to the subscription (subscription_data.metadata.user_id). Never by an email address.
async function userFor(customer: string | null, metaUser?: string | null): Promise<string | null> {
  if (customer) { const { data } = await db.from("subscriptions").select("owner").eq("provider_customer", customer).maybeSingle(); if (data) return data.owner; }
  if (metaUser && /^[0-9a-f-]{36}$/i.test(metaUser)) {
    const { data } = await db.from("subscriptions").select("owner").eq("owner", metaUser).maybeSingle();
    if (data) { if (customer) await db.from("subscriptions").update({ provider_customer: customer }).eq("owner", metaUser); return data.owner; }
  }
  return null;
}
// Stripe retries any event that gets a failure, so an event that changed nothing is reported as a failure.
const fail = (msg: string, status = 500) => new Response(JSON.stringify({ error: msg }), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  const sig = req.headers.get("Stripe-Signature");
  if (!sig) return new Response("Missing signature", { status: 400 });
  let event: Stripe.Event;
  try { event = await stripe.webhooks.constructEventAsync(await req.text(), sig, Deno.env.get("STRIPE_WEBHOOK_SECRET")!, undefined, crypto); }
  catch (e) { return new Response(`Bad signature: ${(e as Error).message}`, { status: 400 }); }

  const o = event.data.object as Record<string, any>;
  if (event.type === "checkout.session.completed") {
    const uid = o.client_reference_id as string | null;
    if (!uid) return fail("Checkout session has no client_reference_id", 422);
    const { data, error } = await db.from("subscriptions").update({ provider_customer: o.customer }).eq("owner", uid).select("owner");
    if (error || !data?.length) return fail("No account found for this checkout");
  }
  if (event.type.startsWith("customer.subscription.")) {
    const uid = await userFor(o.customer, o.metadata?.user_id ?? null);
    if (!uid) return fail("No account found for this customer yet");
    const plan = event.type === "customer.subscription.deleted" ? "free" : planOf(o.items?.data?.[0]?.price?.id);
    if (!plan) return fail("Unknown price on this subscription", 422);
    const { data: upd, error: updErr } = await db.from("subscriptions").update({ plan, status: event.type === "customer.subscription.deleted" ? "active" : mapStatus(o.status), current_period_end: o.current_period_end ? new Date(o.current_period_end * 1000).toISOString() : null, updated_at: new Date().toISOString() }).eq("owner", uid).select("owner");
    if (updErr || !upd?.length) return fail("The subscription was not updated");
  }
  if (event.type === "invoice.paid" || event.type === "invoice.payment_failed") {
    const uid = await userFor(o.customer, o.subscription_details?.metadata?.user_id ?? null);
    await db.from("payments").upsert({ id: o.id, user_id: uid, email: o.customer_email, amount_cents: o.amount_paid || o.amount_due || 0, currency: o.currency ?? "usd", status: event.type === "invoice.paid" ? "succeeded" : "failed", description: o.lines?.data?.[0]?.description ?? "Subscription", created_at: new Date((o.created ?? Date.now() / 1000) * 1000).toISOString() });
  }
  if (event.type === "charge.refunded") {
    await db.from("payments").upsert({ id: `${o.id}_refund`, user_id: await userFor(o.customer, null), email: o.billing_details?.email, amount_cents: -(o.amount_refunded ?? 0), currency: o.currency ?? "usd", status: "refunded", description: "Refund" });
  }
  return new Response(JSON.stringify({ received: true }), { headers: { "Content-Type": "application/json" } });
});
