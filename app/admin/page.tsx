import { requireStaff } from "@/lib/auth";
import Link from "next/link";
import { adminClient } from "@/lib/supabase/server";

export default async function Dashboard() {
  await requireStaff();   // the layout also checks, but a page can be fetched on its own
  const db = adminClient();
  const head = { count: "exact" as const, head: true };
  const [rfqs, companies, toConfirm, inWork, offline] = await Promise.all([
    db.from("rfqs").select("id", head).eq("status", "new"),
    db.from("companies").select("id", head).eq("status", "pending"),
    db.from("orders").select("id", head).eq("status", "placed"),
    db.from("orders").select("id", head).in("status", ["confirmed", "sourcing"]),
    db.from("orders").select("id", head).in("payment_method", ["bank_transfer", "credit"]).eq("payment_status", "unpaid").neq("status", "cancelled"),
  ]);
  const tiles: [string, number | null, string][] = [["New quote requests", rfqs.count, "/admin/rfqs?status=new"], ["Companies to approve", companies.count, "/admin/companies?status=pending"],
    ["Orders to confirm", toConfirm.count, "/admin/orders?status=placed"], ["Orders confirmed / being sourced", inWork.count, "/admin/orders?status=sourcing"], ["Bank-transfer / credit orders not yet paid", offline.count, "/admin/orders?pay=unpaid"]];
  return (
    <section className="sec"><div className="sec-head"><span className="lab">Admin</span><h1>Dashboard</h1></div>
      <div className="dash">{tiles.map(([l, n, h]) => <Link key={l} href={h} className="dtile"><b>{n ?? 0}</b><span>{l}</span></Link>)}</div>
      <p className="note">Start of day: approve new companies (check the GSTIN on the GST portal), answer new RFQs with a quote, then confirm new orders and update the ones in progress.</p>
    </section>
  );
}
