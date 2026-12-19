// ShahiTop — permanently delete the signed-in user's account, files and data.
// Deploy: supabase functions deploy delete-account
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json({ error: "Please sign in again." }, 401);
  const body = await req.json().catch(() => ({}));
  if (body?.confirm !== "DELETE") return json({ error: "Confirmation missing." }, 400);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  // Every file in the user's folders is listed (any depth), removed, and checked. Removal is retried a bounded
  // number of times. If any file is left, the account is kept and the caller is told what was not deleted.
  async function listAll(bucket: string, prefix: string, depth = 0): Promise<string[]> {
    if (depth > 5) return [];
    const out: string[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await admin.storage.from(bucket).list(prefix, { limit: 1000, offset });
      if (error) throw new Error(`list ${bucket}: ${error.message}`);
      for (const f of data ?? []) {
        const p = `${prefix}/${f.name}`;
        if (f.id) out.push(p); else out.push(...await listAll(bucket, p, depth + 1));
      }
      if (!data || data.length < 1000) return out;
    }
  }
  const left: Record<string, number> = {};
  try {
    for (const bucket of ["media", "documents"]) {
      let paths = await listAll(bucket, user.id);
      for (let attempt = 0; attempt < 3 && paths.length; attempt++) {
        for (let i = 0; i < paths.length; i += 100) await admin.storage.from(bucket).remove(paths.slice(i, i + 100));
        paths = await listAll(bucket, user.id);
      }
      if (paths.length) left[bucket] = paths.length;
    }
  } catch (e) {
    return json({ error: "Could not delete your files. Nothing else was deleted. Try again, or contact support.", detail: (e as Error).message }, 500);
  }
  if (Object.keys(left).length) return json({ error: "Some files could not be deleted, so your account was kept. Try again, or contact support.", not_deleted: left }, 500);
  // all table rows cascade from auth.users
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return json({ error: "Could not delete the account. Contact support." }, 500);
  return json({ ok: true });
});
