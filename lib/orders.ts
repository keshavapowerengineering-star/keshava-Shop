import "server-only";
import { adminClient } from "./supabase/server";
import { priceLines } from "./gst";
import { SELLER } from "./config";
import type { Address, Company } from "./types";

export type DraftLine = { product_id: string | null; name: string; option: string; brand?: string; hsn: string; unit: string; qty: number; rate: number; gst_rate: number };

/** Writes an order with GST worked out from the delivery state. Prices must already be checked by the caller. */
export async function createOrder(args: {
  company: Company; userId: string; ship: Address; lines: DraftLine[]; paymentMethod: "online" | "bank_transfer" | "credit";
  poNumber?: string; notes?: string; quoteId?: string | null;
}) {
  const db = adminClient();
  const { lines, totals } = priceLines(args.lines, args.ship.state_code, SELLER.stateCode);
  const status = args.paymentMethod === "online" ? "pending_payment" : "placed";
  const c = args.company;
  const { data: order, error } = await db.from("orders").insert({
    company_id: c.id, placed_by: args.userId, quote_id: args.quoteId ?? null, status, payment_method: args.paymentMethod,
    po_number: args.poNumber || null, notes: args.notes || null, place_of_supply: args.ship.state_code,
    bill_to: { name: c.name, gstin: c.gstin, address: c.billing_address, city: c.city, state_code: c.state_code, pincode: c.pincode },
    ship_to: { label: args.ship.label, name: c.name, address: args.ship.address, city: args.ship.city, state_code: args.ship.state_code, pincode: args.ship.pincode, contact_name: args.ship.contact_name, phone: args.ship.phone },
    subtotal: totals.subtotal, cgst: totals.cgst, sgst: totals.sgst, igst: totals.igst, total: totals.total,
  }).select("id,number,total").single();
  if (error || !order) throw new Error("Could not create the order: " + error?.message);
  const items = lines.map((l, i) => ({ order_id: order.id, product_id: l.product_id, name: l.name, option: l.option, brand: l.brand || "", hsn: l.hsn, unit: l.unit, qty: l.qty, rate: l.rate, gst_rate: l.gst_rate, taxable: l.taxable, tax: l.tax, sort: i }));
  const ins = await db.from("order_items").insert(items);
  if (ins.error) { await db.from("orders").delete().eq("id", order.id); throw new Error("Could not save the order lines."); }
  await db.from("order_events").insert({ order_id: order.id, status, note: "Order placed online", by_user: args.userId });
  return order as { id: string; number: string; total: number };
}

/** Marks an order paid (idempotent). Called from the payment return page and the webhook. */
export async function markPaid(orderId: string, gatewayOrderId: string, raw: unknown) {
  const db = adminClient();
  await db.from("payments").update({ status: "paid", raw }).eq("gateway_order_id", gatewayOrderId);
  const { data } = await db.from("orders").update({ payment_status: "paid", status: "placed" }).eq("id", orderId).eq("payment_status", "unpaid").select("id");
  if (data?.length) await db.from("order_events").insert({ order_id: orderId, status: "placed", note: "Payment received online (Cashfree)" });
  return !!data?.length;
}
