import { requireStaff } from "@/lib/auth";
import Link from "next/link";
import { adminClient } from "@/lib/supabase/server";
import { inr } from "@/lib/money";
import { ORDER_STATUS_LABEL, type OrderStatus } from "@/lib/types";
import { StatusPill } from "@/components/account-nav";

export default async function OrdersAdmin({ searchParams }: { searchParams: Promise<{ status?: string; pay?: string }> }) {
  await requireStaff();   // the layout also checks, but a page can be fetched on its own
  const { status, pay } = await searchParams;
  let q = adminClient().from("orders").select("id,number,status,payment_status,payment_method,total,created_at,po_number,companies(name),invoices(number)").order("created_at", { ascending: false }).limit(300);
  if (status === "sourcing") q = q.in("status", ["confirmed", "sourcing"]);
  else if (status && status in ORDER_STATUS_LABEL) q = q.eq("status", status);
  if (pay === "unpaid") q = q.in("payment_method", ["bank_transfer", "credit"]).eq("payment_status", "unpaid").neq("status", "cancelled");
  const { data } = await q;
  return (
    <section className="sec"><div className="sec-head"><span className="lab">Orders</span><h1>Orders</h1></div>
      <div className="tabs-l">{[["", "All"], ["pending_payment", "Awaiting payment"], ["placed", "To confirm"], ["sourcing", "Confirmed / sourcing"], ["dispatched", "Dispatched"], ["delivered", "Delivered"], ["cancelled", "Cancelled"]].map(([s, l]) => <Link key={s} href={s ? `?status=${s}` : "?"} className={(status || "") === s && !pay ? "cur" : ""}>{l}</Link>)}<Link href="?pay=unpaid" className={pay ? "cur" : ""}>Offline, unpaid</Link></div>
      <table className="tbl"><thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Status</th><th>Payment</th><th>Invoice</th><th className="num">Total</th></tr></thead><tbody>
        {data?.map((o) => { const inv = o.invoices as unknown as { number: string } | { number: string }[] | null; const invNo = Array.isArray(inv) ? inv[0]?.number : inv?.number;
          return <tr key={o.id}><td><Link href={`/admin/orders/${o.id}`}>{o.number}</Link></td><td>{new Date(o.created_at).toLocaleDateString("en-IN")}</td><td>{(o.companies as unknown as { name: string })?.name}{o.po_number && <><br /><small className="dim">PO {o.po_number}</small></>}</td>
            <td><StatusPill s={o.status} label={ORDER_STATUS_LABEL[o.status as OrderStatus]} /></td><td><StatusPill s={o.payment_status} /> <small className="dim">{o.payment_method.replace("_", " ")}</small></td><td>{invNo || "—"}</td><td className="num">{inr(o.total)}</td></tr>; })}
      </tbody></table>
      {!data?.length && <p className="dim">None.</p>}
    </section>
  );
}
