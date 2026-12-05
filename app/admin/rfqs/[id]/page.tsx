import { requireStaff } from "@/lib/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminClient } from "@/lib/supabase/server";
import { ActionForm, Submit } from "@/components/form";
import { StatusPill } from "@/components/account-nav";
import { QuoteBuilder } from "@/components/quote-builder";
import { updateRfq, saveQuote } from "@/app/actions/admin";
import { SELLER } from "@/lib/config";

export default async function RfqAdmin({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();   // the layout also checks, but a page can be fetched on its own
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = adminClient();
  const [{ data: r }, { data: prods }, { data: companies }, { data: quotes }] = await Promise.all([
    db.from("rfqs").select("*").eq("id", id).maybeSingle(),
    db.from("products").select("id,name,unit,hsn,gst_rate,options,brands").eq("active", true).order("name"),
    db.from("companies").select("id,name").eq("status", "approved").order("name"),
    db.from("quotes").select("id,number,status,created_at").eq("rfq_id", id).order("created_at"),
  ]);
  if (!r) notFound();
  const items = r.items as { n: string; c: string; u: string; q: string; o?: string; id?: string }[];
  const byName = new Map((prods || []).map((p) => [p.name, p]));
  const initial = items.map((it) => { const p = (it.id && prods?.find((x) => x.id === it.id)) || byName.get(it.n);
    return { product_id: p?.id || "", description: it.n, option: it.o || "", brand: "", hsn: p?.hsn || "", unit: it.u || p?.unit || "nos", qty: (it.q || "").replace(/[^0-9.]/g, ""), rate: "", gst_rate: String(p ? Number(p.gst_rate) : 18) }; });
  const phone = (r.phone || "").replace(/\D/g, "").slice(-10);
  return (
    <section className="sec">
      <nav className="crumbs flat"><Link href="/admin/rfqs">RFQs</Link><span>/</span><b>{r.number}</b></nav>
      <div className="sec-head"><h1>{r.number} · {r.company_name || r.name}</h1><p><StatusPill s={r.status} /> · received {new Date(r.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</p></div>
      <div className="two-col">
        <div>
          <table className="spec"><tbody>
            <tr><th>Contact</th><td>{r.name}{r.phone && <> · <a href={`tel:${r.phone}`}>{r.phone}</a></>}{r.email && <> · <a href={`mailto:${r.email}`}>{r.email}</a></>}</td></tr>
            <tr><th>Company</th><td>{r.company_name || "—"}{r.gstin && <> · GSTIN {r.gstin}</>}{r.company_id ? <> · <Link href={`/admin/companies/${r.company_id}`}>account</Link></> : " · no account"}</td></tr>
            <tr><th>Deliver to</th><td>{r.deliver_to || "—"}</td></tr><tr><th>Needed</th><td>{r.need_by} · {r.install}</td></tr>
            {r.reference && <tr><th>Reference</th><td>{r.reference}</td></tr>}
            {r.boq_name && <tr><th>BOQ file</th><td><a href={`/api/boq/${r.id}`} target="_blank">{r.boq_name} ↓</a></td></tr>}
          </tbody></table>
          {!!items.length && <><h2>Listed items</h2><ul className="plain">{items.map((it, i) => <li key={i}><b>{it.n}</b>{it.o ? ` (${it.o})` : ""} — {it.q ? `${it.q} ${it.u}` : "qty to confirm"}</li>)}</ul></>}
          {r.more && <><h2>Typed list</h2><pre className="pre">{r.more}</pre></>}
          {phone.length === 10 && <p><a className="btn wa" href={`https://wa.me/91${phone}?text=${encodeURIComponent(`Hello ${r.name}, this is ${SELLER.tradeName} about your quote request ${r.number}.`)}`} target="_blank">WhatsApp {r.name}</a></p>}
        </div>
        <ActionForm action={updateRfq} className="scope"><input type="hidden" name="id" value={r.id} />
          <div className="field"><label htmlFor="rs">Status</label><select id="rs" name="status" defaultValue={r.status}><option value="new">New</option><option value="quoted">Quoted</option><option value="accepted">Accepted</option><option value="closed">Closed / lost</option></select></div>
          <div className="field"><label htmlFor="rc">Linked customer account</label><select id="rc" name="company_id" defaultValue={r.company_id || ""}><option value="">(none)</option>{companies?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div className="field"><label htmlFor="rn">Internal note (dealer contacted, rates received…)</label><textarea id="rn" name="admin_note" rows={4} defaultValue={r.admin_note || ""} /></div>
          <Submit>Save</Submit>
          {!!quotes?.length && <><h3>Quotes for this RFQ</h3><ul className="plain">{quotes.map((q) => <li key={q.id}><Link href={`/admin/quotes/${q.id}`}>{q.number}</Link> <StatusPill s={q.status} /></li>)}</ul></>}
        </ActionForm>
      </div>
      <h2 style={{ marginTop: 40 }}>Make a quote</h2>
      <QuoteBuilder action={saveQuote} products={(prods || []).map((p) => ({ ...p, gst_rate: Number(p.gst_rate), options: p.options as string[], brands: p.brands as string[] }))} initial={initial} rfqId={r.id} companies={companies || []} companyId={r.company_id} />
    </section>
  );
}
