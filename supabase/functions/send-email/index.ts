// ShahiTop: admin email sending through Resend, plus one-click unsubscribe.
// Secrets (set in Supabase, never in the browser): RESEND_API_KEY, EMAIL_FROM ("ShahiTop <hello@yourdomain.com>"), UNSUB_SECRET.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, GET, OPTIONS" };
const APP_URL = Deno.env.get("APP_URL") ?? "https://atheerkhalifah1995-prog.github.io/ListToClose/app/";
const ADDRESS = "ShahiTop, Inc. · 651 N Broad St, Suite 206, Middletown, DE 19709, USA";
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

async function sign(id: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(Deno.env.get("UNSUB_SECRET") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(id));
  return Array.from(new Uint8Array(sig)).slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
}
type R = { user_id: string | null; email: string; full_name?: string | null; brokerage?: string | null };
const fill = (t: string, r: R) => {
  const name = (r.full_name || "").trim(), first = name.split(/\s+/)[0] || "there";
  return t.replace(/\{\{\s*first_name\s*\}\}/g, first).replace(/\{\{\s*name\s*\}\}/g, name || "there")
    .replace(/\{\{\s*brokerage\s*\}\}/g, r.brokerage || "").replace(/\{\{\s*email\s*\}\}/g, r.email).replace(/\{\{\s*app_url\s*\}\}/g, APP_URL);
};
function html(body: string, unsub: string | null) {
  const paras = esc(body).split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px">${p.replace(/\n/g, "<br>").replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#e8492c">$1</a>')}</p>`).join("");
  return `<!DOCTYPE html><html><body style="margin:0;background:#f3f5f8;padding:24px 12px;font:16px/1.6 -apple-system,Segoe UI,Inter,Arial,sans-serif;color:#12131a">
<table role="presentation" width="100%" style="max-width:580px;margin:0 auto;background:#fff;border-radius:14px;border:1px solid #dfe4ec"><tr><td style="padding:28px 30px">
<p style="margin:0 0 20px;font-weight:800;font-size:18px;color:#0f1b2d">ShahiTop</p>${paras}</td></tr></table>
<p style="max-width:580px;margin:14px auto 0;font-size:12px;color:#6b7280;text-align:center">${esc(ADDRESS)}${unsub ? `<br><a href="${unsub}" style="color:#6b7280">Unsubscribe from these emails</a>` : ""}</p></body></html>`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const self = new URL(req.url);

  // One-click unsubscribe link from email footers. The link is built from the email address, so waitlist
  // addresses get one too. A failure is reported as a failure.
  if (req.method === "GET" || (req.method === "POST" && self.searchParams.has("e"))) {
    const e = (self.searchParams.get("e") ?? "").trim().toLowerCase(), t = self.searchParams.get("t") ?? "";
    const page = (msg: string, status = 200) => new Response(`<!DOCTYPE html><meta name="viewport" content="width=device-width"><body style="font:17px system-ui;text-align:center;padding:60px 20px;color:#12131a">${msg}</body>`, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
    if (!/@/.test(e) || t !== (await sign(e))) return page("This unsubscribe link is not valid.", 400);
    const a = await admin.from("profiles").update({ marketing_opt_out: true }).ilike("email", e);
    const w = await admin.from("waitlist").update({ unsubscribed_at: new Date().toISOString() }).ilike("email", e);
    if (a.error || w.error) return page("We could not unsubscribe you just now. Please try the link again, or reply to the email and we will do it by hand.", 500);
    return page("You are unsubscribed from ShahiTop marketing emails.");
  }
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  // Caller must be an admin
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: who } = await admin.auth.getUser(jwt);
  if (!who?.user) return json({ error: "Sign in again." }, 401);
  const { data: isAdmin } = await admin.from("admins").select("user_id").eq("user_id", who.user.id).maybeSingle();
  if (!isAdmin) return json({ error: "Admins only." }, 403);

  const key = Deno.env.get("RESEND_API_KEY"), from = Deno.env.get("EMAIL_FROM");
  if (!key || !from) return json({ error: "Email sending is not set up yet. Add RESEND_API_KEY and EMAIL_FROM in Supabase secrets." }, 503);

  let b: { name?: string; subject?: string; body?: string; segment?: string; user_ids?: string[]; test?: boolean; template_id?: string; category?: string };
  try { b = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
  const subject = (b.subject ?? "").trim().slice(0, 200), body = (b.body ?? "").trim().slice(0, 20000);
  if (!subject || !body) return json({ error: "Subject and message are required." }, 400);
  const transactional = b.category === "transactional";

  // Recipients
  let list: R[] = [];
  if (b.test) {
    const { data: p } = await admin.from("profiles").select("id, email, full_name, brokerage").eq("id", who.user.id).maybeSingle();
    list = [{ user_id: who.user.id, email: who.user.email!, full_name: p?.full_name, brokerage: p?.brokerage }];
  } else if (Array.isArray(b.user_ids) && b.user_ids.length) {
    let q = admin.from("profiles").select("id, email, full_name, brokerage, marketing_opt_out").in("id", b.user_ids.slice(0, 1000));
    const { data } = await q;
    list = (data ?? []).filter((p) => transactional || !p.marketing_opt_out).map((p) => ({ user_id: p.id, email: p.email, full_name: p.full_name, brokerage: p.brokerage }));
  } else if (b.segment === "waitlist") {
    const { data } = await admin.from("waitlist").select("email").is("unsubscribed_at", null);
    list = (data ?? []).map((w) => ({ user_id: null, email: w.email }));
  } else if (b.segment) {
    const { data, error } = await admin.rpc("admin_segment", { p_segment: b.segment });
    if (error) return json({ error: error.message }, 400);
    list = (data ?? []).map((r: R) => r);
  }
  list = list.filter((r) => r.email && /@/.test(r.email));
  if (!list.length) return json({ error: "No recipients in this audience." }, 400);
  if (list.length > 2000) return json({ error: "Audience is over 2,000 people. Narrow it down." }, 400);

  const { data: camp } = b.test ? { data: null } : await admin.from("email_campaigns").insert({ name: (b.name || subject).slice(0, 120), subject, template_id: b.template_id || null, segment: b.user_ids?.length ? `${b.user_ids.length} selected` : (b.segment ?? ""), recipients: list.length, created_by: who.user.id }).select("id").single();

  const fnUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/send-email`;
  let sent = 0, failed = 0;
  for (let i = 0; i < list.length; i += 100) {
    const chunk = list.slice(i, i + 100);
    const msgs = await Promise.all(chunk.map(async (r) => {
      const addr = r.email.trim().toLowerCase();
      const unsub = !transactional ? `${fnUrl}?e=${encodeURIComponent(addr)}&t=${await sign(addr)}` : null;
      return { from, to: [r.email], subject: fill(subject, r), html: html(fill(body, r), unsub), text: fill(body, r) + `\n\n${ADDRESS}` + (unsub ? `\nUnsubscribe: ${unsub}` : ""), ...(unsub ? { headers: { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } } : {}) };
    }));
    // one key per batch, so a retry after a timeout cannot send the same batch twice
    const idem = `${camp?.id ?? "test-" + who.user.id + "-" + Date.now()}-${i}`;
    const res = await fetch("https://api.resend.com/emails/batch", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": idem }, body: JSON.stringify(msgs) });
    const out = await res.json().catch(() => ({}));
    const ids: { id: string }[] = Array.isArray(out?.data) ? out.data : [];
    const rows = chunk.map((r, k) => ({ campaign_id: camp?.id ?? null, user_id: r.user_id, to_email: r.email, subject: fill(subject, r), status: res.ok ? "sent" : "failed", provider_id: ids[k]?.id ?? null, error: res.ok ? null : String(out?.message ?? res.status).slice(0, 300) }));
    if (!b.test) await admin.from("email_log").insert(rows);
    if (res.ok) sent += chunk.length; else failed += chunk.length;
  }
  if (camp?.id) await admin.from("email_campaigns").update({ sent, failed }).eq("id", camp.id);
  return json({ sent, failed, recipients: list.length });
});
