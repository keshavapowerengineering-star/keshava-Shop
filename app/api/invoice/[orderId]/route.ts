import { NextResponse } from "next/server";
import { getMe } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/server";
import { invoicePdf } from "@/lib/invoice-pdf";
import { PAYMENT_LABEL } from "@/lib/types";
import { siteEmail } from "@/lib/config";

export const dynamic = "force-dynamic";

/** GST invoice PDF, for the buyer's company or Keshava staff. Only once staff have issued the invoice. */
export async function GET(_: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const me = await getMe();
  if (!me) return NextResponse.json({ error: "Please log in." }, { status: 401 });
  if (!/^[0-9a-f-]{36}$/.test(orderId)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const db = adminClient();
  const { data: o } = await db.from("orders").select("*").eq("id", orderId).maybeSingle();
  if (!o || (!me.profile.is_staff && o.company_id !== me.company?.id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const [{ data: inv }, { data: items }] = await Promise.all([
    db.from("invoices").select("*").eq("order_id", orderId).maybeSingle(),
    db.from("order_items").select("*").eq("order_id", orderId).order("sort"),
  ]);
  if (!inv) return NextResponse.json({ error: "The invoice has not been issued yet." }, { status: 404 });
  const n = (x: unknown) => Number(x);
  const pdf = await invoicePdf({
    number: inv.number, date: new Date(inv.issued_at), orderNumber: o.number, poNumber: o.po_number, irn: inv.irn, sellerEmail: siteEmail() || undefined,
    paymentNote: o.payment_status === "paid" ? "Paid" : (PAYMENT_LABEL[o.payment_method] || o.payment_method).split(" (")[0],
    billTo: o.bill_to, shipTo: o.ship_to, placeOfSupply: o.place_of_supply,
    lines: (items || []).map((i) => ({ name: i.name, option: i.option, brand: i.brand || "", hsn: i.hsn, qty: n(i.qty), unit: i.unit, rate: n(i.rate), gst_rate: n(i.gst_rate), taxable: n(i.taxable), tax: n(i.tax) })),
    subtotal: n(o.subtotal), cgst: n(o.cgst), sgst: n(o.sgst), igst: n(o.igst), total: n(o.total),
  });
  return new NextResponse(Buffer.from(pdf), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="Invoice-${inv.number.replace(/\//g, "-")}.pdf"`, "cache-control": "private, no-store" } });
}
