import { requireStaff } from "@/lib/auth";
import Link from "next/link";
import { adminClient } from "@/lib/supabase/server";
import { StatusPill } from "@/components/account-nav";

export default async function Companies({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireStaff();   // the layout also checks, but a page can be fetched on its own
  const { status } = await searchParams;
  let q = adminClient().from("companies").select("id,name,gstin,city,status,credit_allowed,created_at,customer_prices(count),profiles(count)").order("created_at", { ascending: false });
  if (status && ["pending", "approved", "suspended"].includes(status)) q = q.eq("status", status);
  const { data } = await q;
  const n = (x: unknown) => (x as { count: number }[] | null)?.[0]?.count ?? 0;
  return (
    <section className="sec"><div className="sec-head"><span className="lab">Customers</span><h1>Companies</h1></div>
      <div className="tabs-l">{[["", "All"], ["pending", "To approve"], ["approved", "Approved"], ["suspended", "On hold"]].map(([s, l]) => <Link key={s} href={s ? `?status=${s}` : "?"} className={(status || "") === s ? "cur" : ""}>{l}</Link>)}</div>
      <table className="tbl"><thead><tr><th>Company</th><th>GSTIN</th><th>City</th><th>Users</th><th>Prices</th><th>Status</th><th>Since</th></tr></thead><tbody>
        {data?.map((c) => <tr key={c.id}><td><Link href={`/admin/companies/${c.id}`}>{c.name}</Link></td><td><code>{c.gstin || "unregistered"}</code></td><td>{c.city}</td><td>{n(c.profiles)}</td><td><Link href={`/admin/companies/${c.id}/prices`}>{n(c.customer_prices)} set</Link></td><td><StatusPill s={c.status} />{c.credit_allowed && <small className="dim"> credit</small>}</td><td>{new Date(c.created_at).toLocaleDateString("en-IN")}</td></tr>)}
      </tbody></table>
      {!data?.length && <p className="dim">None.</p>}
    </section>
  );
}
