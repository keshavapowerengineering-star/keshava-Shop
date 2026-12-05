// Netlify scheduled function, every night at 02:30 IST (21:00 UTC):
//  - deletes BOQ files uploaded more than a day ago but never sent with a quote request
//  - deletes rate-limit rows older than 2 days and error-log rows older than 60 days
// Uses the same environment variables as the shop. Logs: Netlify -> Logs -> Functions -> nightly-tidy.
import { createClient } from "@supabase/supabase-js";

export default async () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) { console.log("nightly-tidy: Supabase is not configured, nothing to do"); return new Response("not configured"); }
  const db = createClient(url, key, { auth: { persistSession: false } });
  const { data: stale, error } = await db.rpc("stale_boq_files");
  let removed = 0;
  if (error) console.error("nightly-tidy: listing stale BOQ files failed:", error.message);
  else if (stale?.length) {
    const { data, error: e2 } = await db.storage.from("boq").remove(stale);
    if (e2) console.error("nightly-tidy: deleting BOQ files failed:", e2.message);
    removed = data?.length || 0;
  }
  const { data: tidy, error: e3 } = await db.rpc("tidy_logs");
  if (e3) console.error("nightly-tidy: tidy_logs failed:", e3.message);
  const msg = `nightly-tidy: ${removed} unsent BOQ file(s) deleted; old log rows deleted: ${JSON.stringify(tidy || {})}`;
  console.log(msg);
  return new Response(msg);
};

export const config = { schedule: "0 21 * * *" };
