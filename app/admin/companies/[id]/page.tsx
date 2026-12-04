import Link from "next/link";
import { notFound } from "next/navigation";
import { adminClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";
import { ActionForm, Submit } from "@/components/form";
import { StateSelect } from "@/components/state-select";
import { StatusPill } from "@/components/account-nav";
import { updateCompanyAdmin, setStaff } from "@/app/actions/admin";
import { inr } from "@/lib/money";

export default async function CompanyAdmin({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const me = await requireStaff();
  const db = adminClient();
  const [{ data: c }, { data: members }, { data: orders }] = await Promise.all([
    db.from("companies").select("*").eq("id", id).maybeSingle(),
    db.from("profiles").select("id,full_name,email,phone,role,is_staff").eq("company_id", id),
    db.from("orders").select("id,number,status,total,created_at").eq("company_id", id).order("created_at", { ascending: false }).limit(10),
  ]);
  if (!c) notFound();
  return (
    <section className="sec">
      <nav className="crumbs flat"><Link href="/admin/companies">Companies</Link><span>/</span><b>{c.name}</b></nav>
      <div className="sec-head"><h1>{c.name}</h1><p><StatusPill s={c.status} /> · GSTIN {c.gstin || "unregistered"} · <Link href={`/admin/companies/${c.id}/prices`}>Price list →</Link></p></div>
      {c.gstin && c.status === "pending" && <p className="notice">Check the GSTIN on the GST portal (Search Taxpayer → by GSTIN): legal name, status “Active”, and address should match before approving.</p>}
      <div className="two-col">
        <ActionForm action={updateCompanyAdmin} className="scope"><input type="hidden" name="id" value={c.id} />
          <div className="field"><label htmlFor="st">Account status</label><select id="st" name="status" defaultValue={c.status}><option value="pending">Pending (no prices, no online orders)</option><option value="approved">Approved</option><option value="suspended">On hold</option></select></div>
          <div className="field"><label htmlFor="nm">Name</label><input id="nm" name="name" defaultValue={c.name} required /></div>
          <div className="row2"><div className="field"><label htmlFor="g">GSTIN (empty = unregistered)</label><input id="g" name="gstin" defaultValue={c.gstin || ""} maxLength={15} /></div><div className="field"><label htmlFor="sc">State (if unregistered)</label><StateSelect id="sc" value={c.state_code} /></div></div>
          <div className="field"><label htmlFor="ba">Billing address</label><textarea id="ba" name="billing_address" rows={2} defaultValue={c.billing_address} /></div>
          <div className="row2"><div className="field"><label htmlFor="ci">City</label><input id="ci" name="city" defaultValue={c.city} /></div><div className="field"><label htmlFor="pc">PIN</label><input id="pc" name="pincode" defaultValue={c.pincode} /></div></div>
          <div className="row2"><div className="field chk"><label><input type="checkbox" name="credit_allowed" defaultChecked={c.credit_allowed} /> May order against invoice (credit)</label></div><div className="field"><label htmlFor="cd">Credit days</label><input id="cd" name="credit_days" type="number" min={0} max={180} defaultValue={c.credit_days} /></div></div>
          <div className="field"><label htmlFor="an">Internal note (not shown to the customer)</label><textarea id="an" name="admin_note" rows={2} defaultValue={c.admin_note || ""} /></div>
          <Submit>Save</Submit></ActionForm>
        <div><h2>Users</h2><table className="tbl"><tbody>{members?.map((m) => <tr key={m.id}><td><b>{m.full_name}</b><br /><small className="dim">{m.email} · {m.phone}</small></td><td>{m.role}{m.is_staff && " · staff"}</td>
          <td>{m.id !== me.userId && <form action={setStaff}><input type="hidden" name="user_id" value={m.id} /><input type="hidden" name="on" value={m.is_staff ? "0" : "1"} /><Submit className="linkish" confirm={m.is_staff ? "Remove admin access?" : `Give ${m.email} full admin access?`}>{m.is_staff ? "Remove staff" : "Make staff"}</Submit></form>}</td></tr>)}</tbody></table>
          <h2>Recent orders</h2><table className="tbl"><tbody>{orders?.map((o) => <tr key={o.id}><td><Link href={`/admin/orders/${o.id}`}>{o.number}</Link></td><td>{new Date(o.created_at).toLocaleDateString("en-IN")}</td><td><StatusPill s={o.status} /></td><td className="num">{inr(o.total)}</td></tr>)}</tbody></table>
          {!orders?.length && <p className="dim">No orders yet.</p>}</div>
      </div>
    </section>
  );
}
