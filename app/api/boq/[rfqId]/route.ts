import { NextResponse } from "next/server";
import { getMe } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Staff-only: short-lived download link for an RFQ's BOQ file. */
export async function GET(req: Request, { params }: { params: Promise<{ rfqId: string }> }) {
  const { rfqId } = await params;
  const me = await getMe();
  if (!me?.profile.is_staff) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  const db = adminClient();
  const { data: r } = await db.from("rfqs").select("boq_path,boq_name").eq("id", rfqId).maybeSingle();
  if (!r?.boq_path) return NextResponse.json({ error: "No file" }, { status: 404 });
  const { data } = await db.storage.from("boq").createSignedUrl(r.boq_path, 120, { download: r.boq_name || true });
  if (!data?.signedUrl) return NextResponse.json({ error: "Could not open the file" }, { status: 500 });
  return NextResponse.redirect(data.signedUrl);
}
