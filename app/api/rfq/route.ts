import { NextResponse } from "next/server";
import { getMe, sameOrigin } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/server";
import { alertStaff } from "@/lib/notify";
import { siteUrl } from "@/lib/config";
import { allowed, clientIp, humanCheck, NOT_HUMAN, TOO_MANY } from "@/lib/guard";

export const dynamic = "force-dynamic";
const PATH_RE = /^\d{4}-\d{2}\/[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,200}$/;
const s = (v: FormDataEntryValue | null, n = 500) => (typeof v === "string" ? v.trim().slice(0, n) : "");

/** Quote request (RFQ) from the quote list page. The BOQ file, if any, was already uploaded via /api/rfq/upload.
 *  Works with or without login. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Bad origin" }, { status: 403 });
  const f = await req.formData().catch(() => null);
  if (!f) return NextResponse.json({ error: "Could not read the form." }, { status: 400 });
  if (s(f.get("bot-field"))) return NextResponse.json({ ok: true }); // honeypot
  const ip = await clientIp(req.headers);
  if (!await humanCheck(s(f.get("cf-turnstile-response"), 4000), ip)) return NextResponse.json({ error: NOT_HUMAN }, { status: 400 });
  if (!await allowed("rfq", ip)) return NextResponse.json({ error: TOO_MANY }, { status: 429 });
  const me = await getMe().catch(() => null);

  let items: { n: string; c: string; u: string; q: string; o?: string }[] = [];
  try {
    const raw = JSON.parse(s(f.get("items_json"), 50000) || "[]");
    if (Array.isArray(raw)) items = raw.slice(0, 300).map((x) => ({ n: String(x.n || "").slice(0, 200), c: String(x.c || "").slice(0, 100), u: String(x.u || "").slice(0, 20), q: String(x.q || "").slice(0, 30), ...(x.o ? { o: String(x.o).slice(0, 120) } : {}) })).filter((x) => x.n);
  } catch { /* ignore */ }
  const more = s(f.get("more"), 10000);
  const boq_path = s(f.get("boq_path"), 300) || null;
  const boq_name = s(f.get("boq_name"), 200) || null;
  const name = s(f.get("name"), 120) || me?.profile.full_name || "";
  const phone = s(f.get("phone"), 30) || me?.profile.phone || "";
  const email = s(f.get("email"), 200) || me?.email || "";
  if (!items.length && !more && !boq_path) return NextResponse.json({ error: "Please add at least one item, type your list, or attach a BOQ." }, { status: 400 });
  if (!name || !(phone || email)) return NextResponse.json({ error: "Please add your name and a phone number or email." }, { status: 400 });

  const db = adminClient();
  if (boq_path) {
    // the file must exist where /api/rfq/upload said it would go
    const dir = boq_path.split("/").slice(0, 2).join("/"), file = boq_path.split("/")[2];
    const ls = PATH_RE.test(boq_path) ? await db.storage.from("boq").list(dir) : null;
    if (!ls || ls.error || !ls.data?.some((o) => o.name === file)) return NextResponse.json({ error: "The attached file did not upload. Please attach it again." }, { status: 400 });
  }
  const row = {
    user_id: me?.userId ?? null, company_id: me?.company?.id ?? null, name, phone, email,
    company_name: s(f.get("company"), 200) || me?.company?.name || null,
    gstin: (s(f.get("gstin"), 15) || me?.company?.gstin || "").toUpperCase() || null,
    deliver_to: s(f.get("deliver_to"), 200), need_by: s(f.get("need_by"), 60), install: s(f.get("install"), 60), reference: s(f.get("reference"), 120),
    items, more, boq_path, boq_name,
  };
  const { data, error } = await db.from("rfqs").insert(row).select("id,number").single();
  if (error) return NextResponse.json({ error: "Your request could not be saved. Please try again or WhatsApp us." }, { status: 500 });
  await alertStaff(`New quote request ${data.number} from ${row.company_name || name}`,
    `${items.length} listed item(s)${more ? " + typed list" : ""}${boq_name ? " + BOQ file" : ""}.\nDeliver to: ${row.deliver_to || "-"}\nNeeded: ${row.need_by}\n\nOpen: ${siteUrl()}/admin/rfqs/${data.id}`);
  return NextResponse.json({ ok: true, number: data.number });
}
