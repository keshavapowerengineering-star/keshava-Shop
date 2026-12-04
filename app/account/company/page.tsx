import type { Metadata } from "next";
import { requireMe } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/server";
import { STATES } from "@/lib/gst";
import { AccountNav, StatusPill } from "@/components/account-nav";
import { ActionForm, Submit } from "@/components/form";
import { StateSelect } from "@/components/state-select";
import { registerCompany, updateCompany, addAddress, deleteAddress, inviteMember, revokeInvite, removeMember } from "@/app/actions/account";

export const metadata: Metadata = { title: "Company & team", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function CompanyPage() {
  const me = await requireMe("/account/company");
  const c = me.company;
  if (!c) return (
    <main id="main"><AccountNav me={me} cur="/account/company" />
      <section className="sec narrow-inner"><div className="sec-head"><span className="lab">Step 2 of 2</span><h1>Add your company</h1><p>We use these details on your GST invoices. The account is approved after we check the GSTIN.</p></div>
        <ActionForm action={registerCompany} className="scope">
          <div className="field"><label htmlFor="cn">Company name (as on GST registration)</label><input id="cn" name="name" required /></div>
          <div className="field"><label htmlFor="gs">GSTIN</label><input id="gs" name="gstin" maxLength={15} style={{ textTransform: "uppercase" }} placeholder="21ABCDE1234F1Z5" /></div>
          <div className="field chk"><label><input type="checkbox" name="unregistered" /> We are not registered under GST</label></div>
          <div className="field"><label htmlFor="ba">Billing address</label><textarea id="ba" name="billing_address" rows={3} required /></div>
          <div className="row2"><div className="field"><label htmlFor="ci">City</label><input id="ci" name="city" required /></div><div className="field"><label htmlFor="pc">PIN code</label><input id="pc" name="pincode" inputMode="numeric" maxLength={6} required /></div></div>
          <div className="field"><label htmlFor="st">State (only used if not GST-registered; otherwise taken from the GSTIN)</label><StateSelect id="st" /></div>
          <Submit>Add company <span className="ar">→</span></Submit>
        </ActionForm></section></main>
  );
  const db = adminClient();
  const [members, invites, addrs] = await Promise.all([
    db.from("profiles").select("id,full_name,email,phone,role").eq("company_id", c.id).order("created_at"),
    db.from("company_invites").select("id,email,role,expires_at").eq("company_id", c.id).is("accepted_at", null).order("created_at"),
    db.from("company_addresses").select("*").eq("company_id", c.id).order("created_at"),
  ]);
  const owner = me.profile.role === "owner";
  return (
    <main id="main"><AccountNav me={me} cur="/account/company" />
      <section className="sec">
        <div className="sec-head"><span className="lab">Company</span><h1>{c.name}</h1><p>GSTIN {c.gstin || "unregistered"} · {STATES[c.state_code]} · <StatusPill s={c.status} /></p></div>
        <div className="two-col">
          <div><h2>Billing details</h2>
            {owner ? <ActionForm action={updateCompany} className="scope">
              <div className="field"><label htmlFor="cn">Company name</label><input id="cn" name="name" defaultValue={c.name} required /></div>
              <div className="field"><label htmlFor="ba">Billing address</label><textarea id="ba" name="billing_address" rows={3} defaultValue={c.billing_address} required /></div>
              <div className="row2"><div className="field"><label htmlFor="ci">City</label><input id="ci" name="city" defaultValue={c.city} required /></div><div className="field"><label htmlFor="pc">PIN code</label><input id="pc" name="pincode" defaultValue={c.pincode} maxLength={6} required /></div></div>
              <Submit>Save</Submit></ActionForm>
              : <p>{c.billing_address}, {c.city} {c.pincode}<br /><span className="dim">Only the account owner can change these.</span></p>}
          </div>
          <div><h2>Team</h2>
            <table className="tbl"><tbody>{members.data?.map((m) => <tr key={m.id}><td><b>{m.full_name || "—"}</b><br /><small className="dim">{m.email}</small></td><td>{m.role}</td>
              <td>{owner && m.id !== me.userId && <form action={removeMember}><input type="hidden" name="user_id" value={m.id} /><Submit className="linkish" confirm={`Remove ${m.full_name || m.email} from ${c.name}?`}>Remove</Submit></form>}</td></tr>)}</tbody></table>
            {!!invites.data?.length && <><h3>Invites not yet accepted</h3><table className="tbl"><tbody>{invites.data.map((i) => <tr key={i.id}><td>{i.email}</td><td>{i.role}</td><td>{owner && <form action={revokeInvite}><input type="hidden" name="id" value={i.id} /><Submit className="linkish">Cancel</Submit></form>}</td></tr>)}</tbody></table></>}
            {owner && <ActionForm action={inviteMember} className="scope tight"><h3>Invite a colleague</h3>
              <div className="row2"><div className="field"><label htmlFor="ie">Their work email</label><input id="ie" name="email" type="email" required /></div>
                <div className="field"><label htmlFor="ir">Role</label><select id="ir" name="role"><option value="buyer">Buyer (can order)</option><option value="owner">Owner (can also manage team)</option></select></div></div>
              <Submit>Create invite link</Submit></ActionForm>}
          </div>
        </div>
        <h2 style={{ marginTop: 40 }}>Delivery addresses</h2>
        <div className="addr-grid">{addrs.data?.map((a) => <div className="addr" key={a.id}><b>{a.label}</b><p>{a.address}<br />{a.city} {a.pincode}, {STATES[a.state_code]}{a.contact_name ? <><br />{a.contact_name}{a.phone ? `, ${a.phone}` : ""}</> : null}</p>
          <form action={deleteAddress}><input type="hidden" name="id" value={a.id} /><Submit className="linkish" confirm="Delete this address?">Delete</Submit></form></div>)}</div>
        <ActionForm action={addAddress} className="scope tight"><h3>Add a delivery address</h3>
          <div className="row2"><div className="field"><label htmlFor="al">Site name</label><input id="al" name="label" placeholder="e.g. Paradip plant stores" required /></div><div className="field"><label htmlFor="ac">Contact person</label><input id="ac" name="contact_name" /></div></div>
          <div className="field"><label htmlFor="aa">Address</label><textarea id="aa" name="address" rows={2} required /></div>
          <div className="row2"><div className="field"><label htmlFor="acity">City</label><input id="acity" name="city" required /></div><div className="field"><label htmlFor="apin">PIN code</label><input id="apin" name="pincode" maxLength={6} required /></div></div>
          <div className="row2"><div className="field"><label htmlFor="ast">State</label><StateSelect id="ast" /></div><div className="field"><label htmlFor="aph">Phone</label><input id="aph" name="phone" type="tel" /></div></div>
          <Submit>Add address</Submit></ActionForm>
      </section></main>
  );
}
