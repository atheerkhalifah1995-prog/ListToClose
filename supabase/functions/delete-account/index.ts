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
  for (const bucket of ["media", "documents"]) {
    // remove every file in the user's folder, page by page
    for (;;) {
      const { data } = await admin.storage.from(bucket).list(user.id, { limit: 100 });
      if (!data?.length) break;
      const paths: string[] = [];
      for (const f of data) {
        if (f.id) paths.push(`${user.id}/${f.name}`);
        else {
          const { data: inner } = await admin.storage.from(bucket).list(`${user.id}/${f.name}`, { limit: 1000 });
          inner?.forEach((g) => paths.push(`${user.id}/${f.name}/${g.name}`));
        }
      }
      if (!paths.length) break;
      await admin.storage.from(bucket).remove(paths);
    }
  }
  // all table rows cascade from auth.users
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return json({ error: "Could not delete the account. Contact support." }, 500);
  return json({ ok: true });
});
