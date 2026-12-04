// ShahiTop — read a signed purchase contract with Claude and return its terms as JSON.
// Deploy:  supabase functions deploy read-contract
// Secret:  supabase secrets set ANTHROPIC_API_KEY=...   (never put this key in the website)
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const DAILY_LIMIT = 25;
const MODEL = Deno.env.get("ANTHROPIC_MODEL") ?? "claude-sonnet-5-5";

const PROMPT = (today: string) => `You read US residential real-estate purchase contracts from any state (for example the Texas TREC 20-17 resale contract, the California RPA, or the Florida FR/BAR contract) together with their financing addenda and amendments.
Extract the deal terms and return ONLY one JSON object, no prose, with exactly these keys:
form (form name or number), state (two-letter code), address (street line only), city (city, state ZIP), price (sales price, number),
buyer, seller (names as written), effectiveDate (YYYY-MM-DD or null), optionDays (inspection/option/due-diligence period in days, or null),
optionFee (number or null), earnestMoney (number or null), financingDays (days for loan approval, or null), surveyDays (days to deliver a survey, or null),
closingDate (YYYY-MM-DD or null), notes (array of short strings: blank fields, handwritten changes, special provisions, other deadlines, anything uncertain).
Use null for anything not in the contract. Never guess a number or a date. If an amendment changes a term, use the amended value and say so in notes.
Today is ${today}; if a date has no year, use its next occurrence.`;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) return json({ error: "Contract reading is not configured yet." }, 503);

  // Who is calling? Only signed-in users may read contracts.
  const auth = req.headers.get("Authorization") ?? "";
  const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } },
  });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json({ error: "Please sign in again." }, 401);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await admin.from("contract_reads").select("id", { count: "exact", head: true })
    .eq("owner", user.id).gte("created_at", since);
  if ((count ?? 0) >= DAILY_LIMIT) return json({ error: "Daily limit reached. Try again tomorrow." }, 429);

  let body: { text?: string; images?: string[] };
  try { body = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
  const text = typeof body.text === "string" ? body.text.slice(0, 150_000) : "";
  const images = Array.isArray(body.images) ? body.images.slice(0, 10).filter((s) => typeof s === "string" && s.length < 6_000_000) : [];
  if (!text && !images.length) return json({ error: "No contract content received." }, 400);

  const content: unknown[] = images.map((b64) => ({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: b64 } }));
  content.push({ type: "text", text: PROMPT(new Date().toISOString().slice(0, 10)) + (text ? "\n\nCONTRACT TEXT:\n" + text : "\n\nThe contract pages are attached as images.") });

  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODEL, max_tokens: 1500, messages: [{ role: "user", content }] }),
  });
  if (!r.ok) return json({ error: "The reader is busy. Try again in a minute." }, 502);
  const out = await r.json();
  const raw = (out.content ?? []).map((c: { text?: string }) => c.text ?? "").join("");
  const m = raw.match(/\{[\s\S]*\}/);
  if (!m) return json({ error: "Could not read the contract terms." }, 422);
  let terms: Record<string, unknown>;
  try { terms = JSON.parse(m[0]); } catch { return json({ error: "Could not read the contract terms." }, 422); }

  await admin.from("contract_reads").insert({ owner: user.id });
  return json({ terms });
});
