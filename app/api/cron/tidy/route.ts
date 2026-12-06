import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Nightly tidy-up for hosts without scheduled functions (AWS Amplify): deletes BOQ files uploaded more than a day
 *  ago but never sent, and old rate-limit and error rows. Called once a night by Supabase Cron with
 *  "Authorization: Bearer <CRON_SECRET>". Same job as netlify/functions/nightly-tidy.mjs. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 24 || req.headers.get("authorization") !== `Bearer ${secret}`) return new NextResponse("Not found", { status: 404 });
  const db = adminClient();
  let removed = 0;
  const { data: stale, error } = await db.rpc("stale_boq_files");
  if (error) console.error("tidy: listing stale BOQ files failed:", error.message);
  else if (stale?.length) {
    const { data, error: e2 } = await db.storage.from("boq").remove(stale as string[]);
    if (e2) console.error("tidy: deleting BOQ files failed:", e2.message);
    removed = data?.length || 0;
  }
  const { data: tidy, error: e3 } = await db.rpc("tidy_logs");
  if (e3) console.error("tidy: tidy_logs failed:", e3.message);
  return NextResponse.json({ boq_files_deleted: removed, old_rows_deleted: tidy || null });
}
