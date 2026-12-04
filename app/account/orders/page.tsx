import Link from "next/link";
import type { Metadata } from "next";
import { requireMe } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/server";
import { inr } from "@/lib/money";
import { ORDER_STATUS_LABEL, type OrderStatus } from "@/lib/types";
import { AccountNav, StatusPill } from "@/components/account-nav";

export const metadata: Metadata = { title: "Orders & invoices", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Orders() {
  const me = await requireMe("/account/orders");
  const { data } = me.company
    ? await adminClient().from("orders").select("id,number,status,payment_status,total,po_number,created_at,invoices(number)").eq("company_id", me.company.id).order("created_at", { ascending: false }).limit(200)
    : { data: [] };
  return (
    <main id="main"><AccountNav me={me} cur="/account/orders" />
      <section className="sec"><div className="sec-head"><span className="lab">History</span><h1>Orders &amp; invoices</h1><p>Every order placed by anyone in your company.</p></div>
        {!data?.length ? <p className="dim">No orders yet.</p> :
          <table className="tbl"><thead><tr><th>Order</th><th>Date</th><th>Your PO</th><th>Status</th><th>Payment</th><th>Invoice</th><th className="num">Total</th></tr></thead><tbody>
            {data.map((o) => { const inv = (o.invoices as unknown as { number: string }[] | { number: string } | null); const invNo = Array.isArray(inv) ? inv[0]?.number : inv?.number;
              return <tr key={o.id}><td><Link href={`/account/orders/${o.id}`}>{o.number}</Link></td><td>{new Date(o.created_at).toLocaleDateString("en-IN")}</td><td>{o.po_number || "—"}</td>
                <td><StatusPill s={o.status} label={ORDER_STATUS_LABEL[o.status as OrderStatus]} /></td><td><StatusPill s={o.payment_status} /></td>
                <td>{invNo ? <a href={`/api/invoice/${o.id}`}>{invNo} ↓</a> : "—"}</td><td className="num">{inr(o.total)}</td></tr>; })}
          </tbody></table>}
      </section></main>
  );
}
