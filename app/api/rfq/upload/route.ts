import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { sameOrigin } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/server";
import { allowed, clientIp, TOO_MANY } from "@/lib/guard";

export const dynamic = "force-dynamic";
const OK_EXT = /\.(pdf|xls|xlsx|csv|doc|docx|jpg|jpeg|png)$/i;

/** Gives the browser a one-time signed URL to upload a BOQ straight into the private "boq" bucket
 *  (Netlify functions cannot take an 8 MB request body). */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Bad origin" }, { status: 403 });
  const b = await req.json().catch(() => null) as { name?: string; size?: number } | null;
  const name = String(b?.name || "").slice(0, 200), size = Number(b?.size);
  if (!await allowed("upload", await clientIp(req.headers))) return NextResponse.json({ error: TOO_MANY }, { status: 429 });
  if (!OK_EXT.test(name) || !(size > 0) || size > 8 * 1024 * 1024) return NextResponse.json({ error: "Please attach a PDF, Excel, Word or photo file under 8 MB." }, { status: 400 });
  const path = `${new Date().toISOString().slice(0, 7)}/${randomUUID()}/${name.replace(/[^A-Za-z0-9._-]+/g, "_")}`;
  const { data, error } = await adminClient().storage.from("boq").createSignedUploadUrl(path);
  if (error || !data) return NextResponse.json({ error: "Upload is not available right now. Please send the file on WhatsApp." }, { status: 500 });
  return NextResponse.json({ path: data.path, token: data.token });
}
