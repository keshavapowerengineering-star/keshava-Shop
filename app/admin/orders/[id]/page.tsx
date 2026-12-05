import { requireStaff } from "@/lib/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminClient } from "@/lib/supabase/server";
import { ORDER_STATUS_LABEL, PAYMENT_LABEL, type OrderStatus } from "@/lib/types";
import { StatusPill } from "@/components/account-nav";
import { OrderView } from "@/components/order-view";
import { ActionForm, Submit } from "@/components/form";
import { updateOrderAdmin, issueInvoice, setLineHsn, saveIrn } from "@/app/actions/admin";

export default async function OrderAdmin({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();   // the layout also checks, but a page can be fetched on its own
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = adminClient();
  const [{ data: o }, { data: items }, { data: events }, { data: inv }, { data: pays }] = await Promise.all([
    db.from("orders").select("*,companies(id,name)").eq("id", id).maybeSingle(),
    db.from("order_items").select("*").eq("order_id", id).order("sort"),
    db.from("order_events").select("status,note,created_at").eq("order_id", id).order("created_at"),
    db.from("invoices").select("*").eq("order_id", id).maybeSingle(),
    db.from("payments").select("gateway_order_id,env,amount,status,created_at").eq("order_id", id).order("created_at"),
  ]);
  if (!o) notFound();
  const { data: by } = o.placed_by ? await db.from("profiles").select("full_name,email,phone").eq("id", o.placed_by).maybeSingle() : { data: null };
  const co = o.companies as unknown as { id: string; name: string };
  return (
    <section className="sec">
      <nav className="crumbs flat"><Link href="/admin/orders">Orders</Link><span>/</span><b>{o.number}</b></nav>
      <div className="sec-head"><h1>Order {o.number}</h1><p><Link href={`/admin/companies/${co.id}`}>{co.name}</Link> · placed by {by?.full_name} ({by?.email}, {by?.phone}) · {new Date(o.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}<br />
        <StatusPill s={o.status} label={ORDER_STATUS_LABEL[o.status as OrderStatus]} /> <StatusPill s={o.payment_status} /> · {PAYMENT_LABEL[o.payment_method]}{o.po_number ? ` · PO ${o.po_number}` : ""}</p></div>
      {o.notes && <div className="callout"><h3>Customer notes</h3><p style={{ whiteSpace: "pre-line" }}>{o.notes}</p></div>}
      <div className="two-col">
        <ActionForm action={updateOrderAdmin} className="scope"><h2>Update</h2><input type="hidden" name="id" value={o.id} />
          <div className="row2"><div className="field"><label htmlFor="os">Status</label><select id="os" name="status" defaultValue={o.status}>{Object.entries(ORDER_STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
            <div className="field"><label htmlFor="ps">Payment</label><select id="ps" name="payment_status" defaultValue={o.payment_status}><option value="unpaid">Unpaid</option><option value="paid">Paid</option><option value="failed">Failed</option><option value="refunded">Refunded</option></select></div></div>
          <div className="field"><label htmlFor="tn">Delivery update shown to the customer (transporter, LR / docket no., expected date)</label><textarea id="tn" name="tracking_note" rows={3} defaultValue={o.tracking_note || ""} /></div>
          <div className="field"><label htmlFor="nt">Note for the history (shown to the customer)</label><input id="nt" name="note" placeholder="e.g. Dealer confirmed stock; dispatch Monday" /></div>
          <Submit>Save</Submit></ActionForm>
        <div><h2>GST invoice</h2>
          {inv ? <><p>Invoice <b>{inv.number}</b> issued {new Date(inv.issued_at).toLocaleDateString("en-IN")}. <a href={`/api/invoice/${o.id}`}>Download PDF ↓</a></p>
            <ActionForm action={saveIrn} className="scope tight"><input type="hidden" name="order_id" value={o.id} /><p className="note">If e-invoicing applies to you, generate the IRN on the IRP portal and record it here; it is printed on the PDF.</p>
              <div className="row2"><div className="field"><label htmlFor="irn">IRN</label><input id="irn" name="irn" defaultValue={inv.irn || ""} /></div><div className="field"><label htmlFor="ack">Ack no.</label><input id="ack" name="ack_no" defaultValue={inv.ack_no || ""} /></div></div><Submit className="btn">Save IRN</Submit></ActionForm></>
            : <ActionForm action={issueInvoice} className="scope tight"><input type="hidden" name="id" value={o.id} /><p>Issue the invoice when the goods are dispatched. The number is taken from the next in this financial year and cannot be changed afterwards.</p><Submit confirm="Issue the GST invoice now? The number cannot be reused.">Issue GST invoice</Submit></ActionForm>}
          <h2>Online payments</h2>{pays?.length ? <table className="tbl"><tbody>{pays.map((p) => <tr key={p.gateway_order_id}><td><code>{p.gateway_order_id}</code></td><td>{p.env === "sandbox" ? "TEST" : "LIVE"}</td><td><StatusPill s={p.status} /></td></tr>)}</tbody></table> : <p className="dim">None.</p>}
        </div>
      </div>
      <OrderView o={o} items={items || []} />
      {!inv && items?.some((i) => !i.hsn) && <div className="callout"><h3>HSN missing on some lines</h3>{items.filter((i) => !i.hsn).map((i) => <form key={i.id} action={setLineHsn} className="inline"><input type="hidden" name="line_id" value={i.id} /><span>{i.name}</span><input name="hsn" placeholder="HSN" size={8} /><Submit className="btn">Set</Submit></form>)}</div>}
      <h2>History</h2><ul className="timeline">{events?.map((e, i) => <li key={i}><b>{ORDER_STATUS_LABEL[e.status as OrderStatus] || e.status}</b> <span className="dim">{new Date(e.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</span>{e.note && <><br />{e.note}</>}</li>)}</ul>
    </section>
  );
}
