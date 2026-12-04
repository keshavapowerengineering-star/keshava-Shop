import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { canBuy, requireMe } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/server";
import { priceLines } from "@/lib/gst";
import { inr } from "@/lib/money";
import { cfEnv } from "@/lib/cashfree";
import { AccountNav, StatusPill } from "@/components/account-nav";
import { ActionForm, Submit } from "@/components/form";
import { AddressChoice, PaymentChoice } from "@/components/checkout-bits";
import { acceptQuote } from "@/app/actions/orders";

export const metadata: Metadata = { title: "Quote", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireMe(`/account/quotes/${id}`);
  if (!me.company || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = adminClient();
  const { data: q } = await db.from("quotes").select("*").eq("id", id).eq("company_id", me.company.id).neq("status", "draft").maybeSingle();
  if (!q) notFound();
  const [{ data: items }, { data: addrs }] = await Promise.all([
    db.from("quote_items").select("*").eq("quote_id", id).order("sort"),
    db.from("company_addresses").select("*").eq("company_id", me.company.id).order("created_at"),
  ]);
  const est = priceLines((items || []).map((i) => ({ qty: Number(i.qty), rate: Number(i.rate), gst_rate: Number(i.gst_rate) })), me.company.state_code);
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  const open = q.status === "sent" && (!q.valid_until || q.valid_until >= today);
  return (
    <main id="main"><AccountNav me={me} cur="/account/quotes" />
      <section className="sec">
        <nav className="crumbs flat"><Link href="/account/quotes">Quotes</Link><span>/</span><b>{q.number}</b></nav>
        <div className="sec-head"><span className="lab">{new Date(q.created_at).toLocaleDateString("en-IN")}</span><h1>Quote {q.number}</h1>
          <p><StatusPill s={open ? q.status : q.status === "sent" ? "expired" : q.status} />{q.valid_until ? ` · Valid until ${new Date(q.valid_until).toLocaleDateString("en-IN")}` : ""}{q.delivery ? ` · Delivery: ${q.delivery}` : ""}</p></div>
        <p><a className="btn" href={`/api/quote-pdf/${q.id}`}>Download quotation PDF ↓</a></p>
        {q.notes && <div className="callout"><p style={{ whiteSpace: "pre-line" }}>{q.notes}</p></div>}
        <table className="tbl"><thead><tr><th>Item</th><th>HSN</th><th className="num">Qty</th><th className="num">Rate</th><th className="num">Amount</th><th className="num">GST</th></tr></thead><tbody>
          {items?.map((i) => <tr key={i.id}><td><b>{i.description}</b>{(i.option || i.brand) && <><br /><small className="dim">{[i.option, i.brand].filter(Boolean).join(" · ")}</small></>}</td><td>{i.hsn || "—"}</td><td className="num">{Number(i.qty)} {i.unit}</td><td className="num">{inr(i.rate)}</td><td className="num">{inr(Number(i.qty) * Number(i.rate))}</td><td className="num">{Number(i.gst_rate)}%</td></tr>)}</tbody></table>
        <div className="totals"><div><span>Taxable value</span><b>{inr(est.totals.subtotal)}</b></div><div><span>GST (final split depends on the delivery state)</span><b>{inr(est.totals.total - est.totals.subtotal)}</b></div><div className="big"><span>Total</span><b>{inr(est.totals.total)}</b></div></div>
        {open && canBuy(me.company) && <ActionForm action={acceptQuote} className="scope narrow-inner"><h2>Order this quote</h2><input type="hidden" name="quote_id" value={q.id} />
          <AddressChoice addrs={addrs || []} />
          <div className="field"><label htmlFor="po">Your PO number (optional)</label><input id="po" name="po_number" maxLength={80} /></div>
          <div className="field"><label htmlFor="nt">Notes (optional)</label><textarea id="nt" name="notes" rows={2} /></div>
          <PaymentChoice credit={me.company.credit_allowed ? me.company.credit_days : null} sandbox={cfEnv() === "sandbox"} />
          <Submit>Accept and place order <span className="ar">→</span></Submit></ActionForm>}
        {open && !canBuy(me.company) && <p className="notice">Online ordering is on hold for your company. You can still accept this quote by sending us your PO.</p>}
      </section></main>
  );
}
