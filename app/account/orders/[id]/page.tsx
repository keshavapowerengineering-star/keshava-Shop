import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { canBuy, requireMe } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/server";
import { ORDER_STATUS_LABEL, PAYMENT_LABEL, type OrderStatus } from "@/lib/types";
import { AccountNav, StatusPill } from "@/components/account-nav";
import { OrderView } from "@/components/order-view";
import { Submit } from "@/components/form";
import { reorder, cancelOrder } from "@/app/actions/orders";

export const metadata: Metadata = { title: "Order", robots: { index: false } };
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ placed?: string; paid?: string }> };

export default async function OrderPage({ params, searchParams }: Props) {
  const { id } = await params; const sp = await searchParams;
  const me = await requireMe(`/account/orders/${id}`);
  if (!me.company || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = adminClient();
  const { data: o } = await db.from("orders").select("*").eq("id", id).eq("company_id", me.company.id).maybeSingle();
  if (!o) notFound();
  const [{ data: items }, { data: events }, { data: inv }] = await Promise.all([
    db.from("order_items").select("*").eq("order_id", id).order("sort"),
    db.from("order_events").select("status,note,created_at").eq("order_id", id).order("created_at"),
    db.from("invoices").select("number,issued_at").eq("order_id", id).maybeSingle(),
  ]);
  const bank = process.env.BANK_DETAILS;
  const reorderOk = canBuy(me.company);
  return (
    <main id="main"><AccountNav me={me} cur="/account/orders" />
      <section className="sec">
        <nav className="crumbs flat"><Link href="/account/orders">Orders</Link><span>/</span><b>{o.number}</b></nav>
        {sp.placed && <p className="notice okm">Thank you. Order {o.number} is placed. We will confirm the delivery date shortly.</p>}
        {sp.paid && <p className="notice okm">Payment received. Thank you.</p>}
        <div className="sec-head"><span className="lab">{new Date(o.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</span><h1>Order {o.number}</h1>
          <p><StatusPill s={o.status} label={ORDER_STATUS_LABEL[o.status as OrderStatus]} /> <StatusPill s={o.payment_status} /> · {PAYMENT_LABEL[o.payment_method]}{o.po_number ? ` · Your PO ${o.po_number}` : ""}</p></div>
        <div className="hero-cta">
          {o.payment_method === "online" && o.payment_status !== "paid" && o.status !== "cancelled" && <Link className="btn solid" href={`/pay/${o.id}`}>Pay now <span className="ar">→</span></Link>}
          {inv && <a className="btn solid" href={`/api/invoice/${o.id}`}>Download GST invoice {inv.number} <span className="ar">↓</span></a>}
          {reorderOk && <form action={reorder}><input type="hidden" name="order_id" value={o.id} /><Submit className="btn">Order these again</Submit></form>}
          {o.status === "pending_payment" && o.payment_status === "unpaid" && <form action={cancelOrder}><input type="hidden" name="order_id" value={o.id} /><Submit className="btn" confirm="Cancel this order?">Cancel order</Submit></form>}
        </div>
        {o.payment_method === "bank_transfer" && o.payment_status !== "paid" && <div className="callout"><h3>Bank transfer</h3><p>{bank ? <span style={{ whiteSpace: "pre-line" }}>{bank}</span> : "We will send our bank details with the order confirmation."}<br />Please quote <b>{o.number}</b> as the payment reference.</p></div>}
        {o.tracking_note && <div className="callout"><h3>Delivery update</h3><p style={{ whiteSpace: "pre-line" }}>{o.tracking_note}</p></div>}
        <OrderView o={o} items={items || []} />
        <h2>History</h2><ul className="timeline">{events?.map((e, i) => <li key={i}><b>{ORDER_STATUS_LABEL[e.status as OrderStatus] || e.status}</b> <span className="dim">{new Date(e.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</span>{e.note && <><br />{e.note}</>}</li>)}</ul>
      </section></main>
  );
}
