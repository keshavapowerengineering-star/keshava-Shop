import Link from "next/link";
import type { Metadata } from "next";
import { requireMe } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/server";
import { AccountNav, StatusPill } from "@/components/account-nav";

export const metadata: Metadata = { title: "Quotes", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Quotes() {
  const me = await requireMe("/account/quotes");
  const db = adminClient();
  const cid = me.company?.id;
  const [{ data: quotes }, { data: rfqs }] = await Promise.all([
    cid ? db.from("quotes").select("id,number,status,valid_until,created_at").eq("company_id", cid).neq("status", "draft").order("created_at", { ascending: false }) : Promise.resolve({ data: [] }),
    cid ? db.from("rfqs").select("id,number,status,created_at,items,boq_name").or(`company_id.eq.${cid},user_id.eq.${me.userId}`).order("created_at", { ascending: false }).limit(50)
        : db.from("rfqs").select("id,number,status,created_at,items,boq_name").eq("user_id", me.userId).order("created_at", { ascending: false }).limit(50),
  ]);
  return (
    <main id="main"><AccountNav me={me} cur="/account/quotes" />
      <section className="sec"><div className="sec-head"><span className="lab">Quotes</span><h1>Quotes &amp; requests</h1><p>Quotes we have sent you can be ordered here in one step.</p></div>
        <h2>Quotes from us</h2>
        {!quotes?.length ? <p className="dim">No quotes yet. <Link href="/quote">Send a quote request</Link>.</p> :
          <table className="tbl"><thead><tr><th>Quote</th><th>Date</th><th>Valid until</th><th>Status</th></tr></thead><tbody>
            {quotes.map((q) => <tr key={q.id}><td><Link href={`/account/quotes/${q.id}`}>{q.number}</Link></td><td>{new Date(q.created_at).toLocaleDateString("en-IN")}</td><td>{q.valid_until ? new Date(q.valid_until).toLocaleDateString("en-IN") : "—"}</td><td><StatusPill s={q.status} /></td></tr>)}</tbody></table>}
        <h2 style={{ marginTop: 36 }}>Your requests</h2>
        {!rfqs?.length ? <p className="dim">No requests yet.</p> :
          <table className="tbl"><thead><tr><th>Request</th><th>Date</th><th>Items</th><th>Status</th></tr></thead><tbody>
            {rfqs.map((r) => <tr key={r.id}><td>{r.number}</td><td>{new Date(r.created_at).toLocaleDateString("en-IN")}</td><td>{(r.items as unknown[]).length} listed{r.boq_name ? " + BOQ" : ""}</td><td><StatusPill s={r.status} /></td></tr>)}</tbody></table>}
      </section></main>
  );
}
