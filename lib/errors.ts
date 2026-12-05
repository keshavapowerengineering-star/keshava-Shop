import "server-only";
import { adminClient } from "./supabase/server";
import { alertStaff } from "./notify";
import { siteUrl } from "./config";

/** Records a server error in error_log (Admin -> Health) and emails staff, at most once per 30 minutes so a broken
 *  page does not flood the inbox. Never throws. */
export async function recordError(e: { path: string; kind: string; message: string; digest?: string }) {
  try {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return;
    const db = adminClient();
    const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const { count } = await db.from("error_log").select("id", { count: "exact", head: true }).gte("at", since);
    await db.from("error_log").insert({ path: e.path.slice(0, 300), kind: e.kind.slice(0, 20), message: e.message.slice(0, 2000), digest: e.digest?.slice(0, 100) ?? null });
    if (!count) await alertStaff(`Shop error on ${e.path.slice(0, 80)}`,
      `${e.message.slice(0, 1500)}\n\nMore errors in the next 30 minutes are logged without email.\nSee ${siteUrl()}/admin/health`);
  } catch (err) { console.error("could not record error:", (err as Error).message); }
}
