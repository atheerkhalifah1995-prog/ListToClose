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
Today is ${today}. If a date has no year, or a blank is empty, return null for it and say so in notes. Never fill in a printed default for a blank.
Report every checkbox as ticked or not ticked when it changes a term (cash or financed, survey choice, option or termination boxes). Read every page, including addenda and amendments.`;

const MAX_TEXT = 150_000, MAX_IMAGES = 20;
const isDay = (v: unknown) => {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + "T00:00:00Z");
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};
const inRange = (v: unknown, lo: number, hi: number, whole = false) =>
  typeof v === "number" && isFinite(v) && v >= lo && v <= hi && (!whole || Number.isInteger(v));
const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

// The AI's answer is checked against a fixed schema. Anything that does not fit is dropped to null and noted.
function checkTerms(t: Record<string, unknown>) {
  const notes: string[] = Array.isArray(t.notes) ? t.notes.filter((n) => typeof n === "string").map((n) => (n as string).slice(0, 300)).slice(0, 20) : [];
  const drop = (k: string) => { notes.push(`The reader's value for ${k} was not valid, so it was left empty.`); return null; };
  const date = (k: string) => t[k] == null ? null : isDay(t[k]) ? t[k] : drop(k);
  const n = (k: string, lo: number, hi: number, whole = false) => t[k] == null ? null : inRange(t[k], lo, hi, whole) ? t[k] : drop(k);
  const state = typeof t.state === "string" && /^[A-Z]{2}$/.test(t.state) ? t.state : null;
  return {
    form: str(t.form, 200), state, address: str(t.address, 200), city: str(t.city, 120),
    price: n("price", 0, 1e10), buyer: str(t.buyer, 200), seller: str(t.seller, 200),
    effectiveDate: date("effectiveDate"), closingDate: date("closingDate"),
    optionDays: n("optionDays", 0, 60, true), optionFee: n("optionFee", 0, 1e8), earnestMoney: n("earnestMoney", 0, 1e10),
    financingDays: n("financingDays", 0, 120, true), surveyDays: n("surveyDays", 0, 60, true), notes,
  };
}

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
  let body: { text?: string; images?: string[] };
  try { body = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
  const text = typeof body.text === "string" ? body.text : "";
  const images = Array.isArray(body.images) ? body.images : [];
  // Every page is read or the request is refused. Nothing is cut off silently.
  if (text.length > MAX_TEXT) return json({ error: "This contract has more text than the reader accepts. Nothing was read." }, 413);
  if (images.length > MAX_IMAGES) return json({ error: `The reader accepts up to ${MAX_IMAGES} scanned pages. Nothing was read.` }, 413);
  if (images.some((s) => typeof s !== "string" || s.length >= 6_000_000)) return json({ error: "A scanned page is too large or not an image. Nothing was read." }, 413);
  if (!text && !images.length) return json({ error: "No contract content received." }, 400);

  // Claim the read before calling the AI, so simultaneous and failed reads count against the limit.
  const { data: ok, error: claimErr } = await admin.rpc("claim_contract_read", { p_owner: user.id, p_limit: DAILY_LIMIT });
  if (claimErr) {
    // The 20261219 migration has not run yet: count, then record the read before the AI call.
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const { count } = await admin.from("contract_reads").select("id", { count: "exact", head: true }).eq("owner", user.id).gte("created_at", since);
    if ((count ?? 0) >= DAILY_LIMIT) return json({ error: "Daily limit reached. Try again tomorrow." }, 429);
    await admin.from("contract_reads").insert({ owner: user.id });
  } else if (!ok) return json({ error: "Daily limit reached. Try again tomorrow." }, 429);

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
  if (!terms || typeof terms !== "object" || Array.isArray(terms)) return json({ error: "Could not read the contract terms." }, 422);
  return json({ terms: checkTerms(terms) });
});
