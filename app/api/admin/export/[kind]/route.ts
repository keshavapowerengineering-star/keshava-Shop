import { requireStaff } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/server";
import { selectAll } from "@/lib/supabase/all";

export const dynamic = "force-dynamic";

const ist = (t: string | null | undefined) => t ? new Date(new Date(t).getTime() + 330 * 60000).toISOString().replace("T", " ").slice(0, 16) : "";
const cell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? `"${s.replace(/"/g, '""').replace(/^([=+\-@])/, "'$1")}"` : s;   // quote; stop Excel formulas
};
const addr = (a: unknown) => { const x = (a || {}) as Record<string, string>; return [x.name, x.address, x.city, x.pincode, x.state_code && `State ${x.state_code}`, x.gstin && `GSTIN ${x.gstin}`].filter(Boolean).join(", "); };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Rec = Record<string, any>;   // rows with joined tables, read by column name below
type Sheet = { cols: string[]; rows: () => Promise<unknown[][]> };
const db = () => adminClient();
const SHEETS: Record<string, Sheet> = {
  orders: {
    cols: ["order_no", "date_ist", "company", "gstin", "status", "payment_method", "payment_status", "po_no", "place_of_supply", "taxable", "cgst", "sgst", "igst", "total", "invoice_no", "bill_to", "ship_to"],
    rows: async () => (await selectAll<Rec>((a, b) =>
      db().from("orders").select("number,created_at,status,payment_method,payment_status,po_number,place_of_supply,subtotal,cgst,sgst,igst,total,bill_to,ship_to,companies(name,gstin),invoices(number)").order("created_at").order("id").range(a, b)))
      .map((o) => { const inv = Array.isArray(o.invoices) ? o.invoices[0] : o.invoices;
        return [o.number, ist(o.created_at as string), o.companies?.name, o.companies?.gstin, o.status, o.payment_method, o.payment_status, o.po_number, o.place_of_supply, o.subtotal, o.cgst, o.sgst, o.igst, o.total, inv?.number, addr(o.bill_to), addr(o.ship_to)]; }),
  },
  "order-lines": {
    cols: ["order_no", "date_ist", "product_code", "name", "size_or_catalogue_no", "brand", "hsn", "unit", "qty", "rate_before_gst", "gst_rate", "taxable", "tax"],
    rows: async () => (await selectAll<Rec>((a, b) =>
      db().from("order_items").select("product_id,name,option,brand,hsn,unit,qty,rate,gst_rate,taxable,tax,orders(number,created_at)").order("order_id").order("sort").order("id").range(a, b)))
      .map((l) => [l.orders?.number, ist(l.orders?.created_at), l.product_id, l.name, l.option, l.brand, l.hsn, l.unit, l.qty, l.rate, l.gst_rate, l.taxable, l.tax]),
  },
  invoices: {
    cols: ["invoice_no", "financial_year", "issued_ist", "order_no", "company", "gstin", "place_of_supply", "taxable", "cgst", "sgst", "igst", "total", "irn", "ack_no"],
    rows: async () => (await selectAll<Rec>((a, b) =>
      db().from("invoices").select("number,fy,issued_at,irn,ack_no,orders(number,place_of_supply,subtotal,cgst,sgst,igst,total,companies(name,gstin))").order("issued_at").order("id").range(a, b)))
      .map((i) => [i.number, i.fy, ist(i.issued_at as string), i.orders?.number, i.orders?.companies?.name, i.orders?.companies?.gstin, i.orders?.place_of_supply, i.orders?.subtotal, i.orders?.cgst, i.orders?.sgst, i.orders?.igst, i.orders?.total, i.irn, i.ack_no]),
  },
  customers: {
    cols: ["company", "gstin", "state_code", "city", "pincode", "billing_address", "status", "credit_allowed", "credit_days", "created_ist"],
    rows: async () => (await selectAll<Rec>((a, b) => db().from("companies").select("name,gstin,state_code,city,pincode,billing_address,status,credit_allowed,credit_days,created_at").order("name").order("id").range(a, b)))
      .map((c) => [c.name, c.gstin, c.state_code, c.city, c.pincode, c.billing_address, c.status, c.credit_allowed, c.credit_days, ist(c.created_at as string)]),
  },
  "quote-requests": {
    cols: ["rfq_no", "date_ist", "status", "name", "company", "phone", "email", "gstin", "deliver_to", "need_by", "items", "typed_list", "boq_file"],
    rows: async () => (await selectAll<Rec>((a, b) =>
      db().from("rfqs").select("number,created_at,status,name,company_name,phone,email,gstin,deliver_to,need_by,items,more,boq_name").order("created_at").order("id").range(a, b)))
      .map((r) => [r.number, ist(r.created_at as string), r.status, r.name, r.company_name, r.phone, r.email, r.gstin, r.deliver_to, r.need_by, (r.items || []).map((x: { n: string; q: string; u: string; o?: string }) => `${x.n}${x.o ? ` (${x.o})` : ""} x ${x.q || "?"} ${x.u || ""}`).join("; "), r.more, r.boq_name]),
  },
  "list-prices": {
    cols: ["product_code", "size_or_catalogue_no", "brand", "price_before_gst", "mrp_before_gst", "updated_ist"],
    rows: async () => (await selectAll<Rec>((a, b) => db().from("list_prices").select("product_id,option,brand,price,mrp,updated_at").order("product_id").order("id").range(a, b)))
      .map((p) => [p.product_id, p.option, p.brand, p.price, p.mrp, ist(p.updated_at as string)]),
  },
};

/** Admin -> Export: one CSV per kind, for Excel, your CA or a backup. Staff only. */
export async function GET(_req: Request, { params }: { params: Promise<{ kind: string }> }) {
  await requireStaff();
  const { kind } = await params;
  const sheet = SHEETS[kind];
  if (!sheet) return new Response("Unknown export", { status: 404 });
  let rows: unknown[][];
  try { rows = await sheet.rows(); } catch (e) { return new Response("Export failed: " + (e as Error).message, { status: 500 }); }
  const csv = "﻿" + [sheet.cols, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
  const day = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="keshava-${kind}-${day}.csv"`, "cache-control": "private, no-store" } });
}
