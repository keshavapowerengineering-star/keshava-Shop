import { requireStaff } from "@/lib/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminClient } from "@/lib/supabase/server";
import { StatusPill } from "@/components/account-nav";
import { Submit } from "@/components/form";
import { QuoteBuilder } from "@/components/quote-builder";
import { setQuoteStatus, saveQuote } from "@/app/actions/admin";
import { inr } from "@/lib/money";

export default async function QuoteAdmin({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();   // the layout also checks, but a page can be fetched on its own
  const { id } = await params;
  const db = adminClient();
  if (id === "new") {
    const [{ data: prods }, { data: companies }] = await Promise.all([
      db.from("products").select("id,name,unit,hsn,gst_rate,options,brands").eq("active", true).order("name"),
      db.from("companies").select("id,name").eq("status", "approved").order("name"),
    ]);
    return <section className="sec"><nav className="crumbs flat"><Link href="/admin/quotes">Quotes</Link><span>/</span><b>New</b></nav><div className="sec-head"><h1>New quote</h1></div>
      <QuoteBuilder action={saveQuote} products={(prods || []).map((p) => ({ ...p, gst_rate: Number(p.gst_rate), options: p.options as string[], brands: p.brands as string[] }))} initial={[]} rfqId={null} companies={companies || []} companyId={null} /></section>;
  }
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [{ data: q }, { data: items }] = await Promise.all([
    db.from("quotes").select("*,companies(name),rfqs(id,number,name,phone)").eq("id", id).maybeSingle(),
    db.from("quote_items").select("*").eq("quote_id", id).order("sort"),
  ]);
  if (!q) notFound();
  const co = q.companies as unknown as { name: string } | null, rf = q.rfqs as unknown as { id: string; number: string; name: string; phone: string } | null;
  const sub = (items || []).reduce((a, i) => a + Number(i.qty) * Number(i.rate), 0), tax = (items || []).reduce((a, i) => a + Number(i.qty) * Number(i.rate) * Number(i.gst_rate) / 100, 0);
  const phone = (rf?.phone || "").replace(/\D/g, "").slice(-10);
  return (
    <section className="sec">
      <nav className="crumbs flat"><Link href="/admin/quotes">Quotes</Link><span>/</span><b>{q.number}</b></nav>
      <div className="sec-head"><h1>Quote {q.number}</h1><p><StatusPill s={q.status} /> · for {co?.name || rf?.name || "—"}{rf && <> · <Link href={`/admin/rfqs/${rf.id}`}>{rf.number}</Link></>}{q.valid_until ? ` · valid until ${new Date(q.valid_until).toLocaleDateString("en-IN")}` : ""}</p></div>
      <div className="hero-cta">
        <a className="btn solid" href={`/api/quote-pdf/${q.id}`}>Download PDF ↓</a>
        {phone.length === 10 && <a className="btn wa" target="_blank" href={`https://wa.me/91${phone}?text=${encodeURIComponent(`Hello ${rf?.name}, please find our quotation ${q.number} for your request ${rf?.number}. Total ${inr(sub + tax)} incl. GST.`)}`}>WhatsApp the customer (attach the PDF)</a>}
        {q.status === "draft" && <form action={setQuoteStatus}><input type="hidden" name="id" value={q.id} /><input type="hidden" name="status" value="sent" /><Submit className="btn">Mark as sent</Submit></form>}
        {q.status === "sent" && <form action={setQuoteStatus}><input type="hidden" name="id" value={q.id} /><input type="hidden" name="status" value="withdrawn" /><Submit className="btn" confirm="Withdraw this quote? The customer can no longer order it.">Withdraw</Submit></form>}
      </div>
      {q.company_id && q.status === "sent" && <p className="note">The customer sees this quote in their account and can order it in one step.</p>}
      <table className="tbl"><thead><tr><th>Item</th><th>HSN</th><th className="num">Qty</th><th className="num">Rate</th><th className="num">Amount</th><th className="num">GST</th></tr></thead><tbody>
        {items?.map((i) => <tr key={i.id}><td><b>{i.description}</b>{(i.option || i.brand) && <><br /><small className="dim">{[i.option, i.brand].filter(Boolean).join(" · ")}</small></>}</td><td>{i.hsn || "—"}</td><td className="num">{Number(i.qty)} {i.unit}</td><td className="num">{inr(i.rate)}</td><td className="num">{inr(Number(i.qty) * Number(i.rate))}</td><td className="num">{Number(i.gst_rate)}%</td></tr>)}</tbody></table>
      <div className="totals"><div><span>Taxable value</span><b>{inr(sub)}</b></div><div><span>GST</span><b>{inr(tax)}</b></div><div className="big"><span>Total</span><b>{inr(sub + tax)}</b></div></div>
      {q.notes && <p style={{ whiteSpace: "pre-line" }}>{q.notes}</p>}
    </section>
  );
}
