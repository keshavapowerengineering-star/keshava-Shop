import { requireStaff } from "@/lib/auth";
import Link from "next/link";
import { adminClient } from "@/lib/supabase/server";
import { StatusPill } from "@/components/account-nav";

export default async function Rfqs({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireStaff();   // the layout also checks, but a page can be fetched on its own
  const { status } = await searchParams;
  let q = adminClient().from("rfqs").select("id,number,name,company_name,phone,deliver_to,need_by,status,items,boq_name,more,created_at,company_id").order("created_at", { ascending: false }).limit(300);
  if (status && ["new", "quoted", "accepted", "closed"].includes(status)) q = q.eq("status", status);
  const { data } = await q;
  return (
    <section className="sec"><div className="sec-head"><span className="lab">Quote requests</span><h1>RFQs</h1></div>
      <div className="tabs-l">{[["", "All"], ["new", "New"], ["quoted", "Quoted"], ["accepted", "Accepted"], ["closed", "Closed"]].map(([s, l]) => <Link key={s} href={s ? `?status=${s}` : "?"} className={(status || "") === s ? "cur" : ""}>{l}</Link>)}</div>
      <table className="tbl"><thead><tr><th>RFQ</th><th>Received</th><th>From</th><th>What</th><th>Needed</th><th>Status</th></tr></thead><tbody>
        {data?.map((r) => <tr key={r.id}><td><Link href={`/admin/rfqs/${r.id}`}>{r.number}</Link></td><td>{new Date(r.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}</td>
          <td><b>{r.company_name || r.name}</b>{r.company_id && <small className="dim"> · account</small>}<br /><small className="dim">{r.name} {r.phone}</small></td>
          <td>{(r.items as unknown[]).length} item(s){r.more ? " + typed list" : ""}{r.boq_name ? " + BOQ" : ""}</td><td>{r.need_by}<br /><small className="dim">{r.deliver_to}</small></td><td><StatusPill s={r.status} /></td></tr>)}
      </tbody></table>
      {!data?.length && <p className="dim">None.</p>}
    </section>
  );
}
