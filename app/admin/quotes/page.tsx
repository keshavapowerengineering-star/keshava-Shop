import { requireStaff } from "@/lib/auth";
import Link from "next/link";
import { adminClient } from "@/lib/supabase/server";
import { StatusPill } from "@/components/account-nav";

export default async function Quotes() {
  await requireStaff();   // the layout also checks, but a page can be fetched on its own
  const { data } = await adminClient().from("quotes").select("id,number,status,valid_until,created_at,companies(name),rfqs(number,name,company_name)").order("created_at", { ascending: false }).limit(300);
  return (
    <section className="sec"><div className="sec-head"><span className="lab">Quotes</span><h1>Quotes</h1><p>To make a new quote, open an RFQ, or <Link href="/admin/quotes/new">start a blank quote</Link>.</p></div>
      <table className="tbl"><thead><tr><th>Quote</th><th>Date</th><th>For</th><th>RFQ</th><th>Valid until</th><th>Status</th></tr></thead><tbody>
        {data?.map((q) => { const co = q.companies as unknown as { name: string } | null; const rf = q.rfqs as unknown as { number: string; name: string; company_name: string } | null;
          return <tr key={q.id}><td><Link href={`/admin/quotes/${q.id}`}>{q.number}</Link></td><td>{new Date(q.created_at).toLocaleDateString("en-IN")}</td><td>{co?.name || rf?.company_name || rf?.name || "—"}</td><td>{rf?.number || "—"}</td><td>{q.valid_until ? new Date(q.valid_until).toLocaleDateString("en-IN") : "—"}</td><td><StatusPill s={q.status} /></td></tr>; })}
      </tbody></table>
    </section>
  );
}
