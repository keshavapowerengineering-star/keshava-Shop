import { NextResponse } from "next/server";
import { getMe } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/server";
import { invoicePdf } from "@/lib/invoice-pdf";
import { priceLines } from "@/lib/gst";
import { siteEmail, SELLER } from "@/lib/config";

export const dynamic = "force-dynamic";

/** Quotation PDF: staff, or a member of the quoted company once it is sent. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await getMe();
  if (!me || !/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const db = adminClient();
  const { data: q } = await db.from("quotes").select("*,companies(*),rfqs(number,name,company_name,phone,email,gstin,deliver_to)").eq("id", id).maybeSingle();
  if (!q || (!me.profile.is_staff && (q.status === "draft" || q.company_id !== me.company?.id))) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { data: items } = await db.from("quote_items").select("*").eq("quote_id", id).order("sort");
  const co = q.companies as { name: string; gstin: string | null; billing_address: string; city: string; state_code: string; pincode: string } | null;
  const rf = q.rfqs as { number: string; name: string; company_name: string | null; phone: string | null; email: string | null; gstin: string | null; deliver_to: string | null } | null;
  const party = co ? { name: co.name, gstin: co.gstin, address: co.billing_address, city: co.city, state_code: co.state_code, pincode: co.pincode }
    : { name: rf?.company_name || rf?.name || "", gstin: rf?.gstin, address: rf?.deliver_to || "", city: "", state_code: rf?.gstin?.slice(0, 2) || "", pincode: "", contact_name: rf?.name, phone: rf?.phone };
  const pos = party.state_code || SELLER.stateCode;
  const { lines, totals } = priceLines((items || []).map((i) => ({ name: i.description, option: i.option, brand: i.brand || "", hsn: i.hsn, unit: i.unit, qty: Number(i.qty), rate: Number(i.rate), gst_rate: Number(i.gst_rate) })), pos);
  const pdf = await invoicePdf({ kind: "quote", number: q.number, date: new Date(q.created_at), orderNumber: "", poNumber: rf?.number || null, paymentNote: "",
    validUntil: q.valid_until, delivery: q.delivery, notes: q.notes, billTo: party, shipTo: party, placeOfSupply: pos, sellerEmail: siteEmail() || undefined,
    lines, subtotal: totals.subtotal, cgst: totals.cgst, sgst: totals.sgst, igst: totals.igst, total: totals.total });
  return new NextResponse(Buffer.from(pdf), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="Quotation-${q.number}.pdf"`, "cache-control": "private, no-store" } });
}
