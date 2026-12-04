import Link from "next/link";
import type { Metadata } from "next";
import { requireMe } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/server";
import { inr } from "@/lib/money";
import { ORDER_STATUS_LABEL, type OrderStatus } from "@/lib/types";
import { AccountNav, StatusPill } from "@/components/account-nav";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Account() {
  const me = await requireMe("/account");
  const c = me.company;
  const db = adminClient();
  const [orders, quotes] = c ? await Promise.all([
    db.from("orders").select("id,number,status,total,created_at").eq("company_id", c.id).order("created_at", { ascending: false }).limit(5),
    db.from("quotes").select("id,number,status,valid_until,created_at").eq("company_id", c.id).eq("status", "sent").order("created_at", { ascending: false }).limit(5),
  ]) : [{ data: [] }, { data: [] }];
  return (
    <main id="main">
      <AccountNav me={me} cur="/account" />
      <section className="sec">
        {!c && <div className="callout"><h2>Add your company</h2><p>Add your company and GSTIN to get account prices, order online and receive GST invoices. If a colleague already has an account for your company, ask them to invite you instead.</p><Link className="btn solid" href="/account/company">Add company <span className="ar">→</span></Link></div>}
        {c?.status === "pending" && <div className="callout"><h2>Awaiting approval</h2><p>We are checking <b>{c.name}</b>{c.gstin ? ` (GSTIN ${c.gstin})` : ""}. You can already order at list prices; once approved you also see your company&#8217;s own prices and any credit terms.</p><div className="hero-cta"><Link className="btn solid" href="/">Shop supplies <span className="ar">→</span></Link><Link className="btn" href="/cart">Cart</Link></div></div>}
        {c?.status === "suspended" && <div className="callout"><h2>Account on hold</h2><p>Online ordering is paused for this company. Please call us on the number below.</p></div>}
        {c?.status === "approved" && <div className="callout ok"><h2>{c.name}</h2><p>Your account is approved. Product pages show your company&#8217;s prices where we have agreed them, and list prices elsewhere; items without a price can still go on the quote list.{c.credit_allowed ? ` Credit terms: ${c.credit_days} days.` : ""}</p><div className="hero-cta"><Link className="btn solid" href="/">Shop supplies <span className="ar">→</span></Link><Link className="btn" href="/cart">Cart</Link></div></div>}
        {c && <div className="two-col">
          <div><h2>Recent orders</h2>{orders.data?.length ? <table className="tbl"><tbody>{orders.data.map((o) => <tr key={o.id}><td><Link href={`/account/orders/${o.id}`}>{o.number}</Link></td><td>{new Date(o.created_at).toLocaleDateString("en-IN")}</td><td><StatusPill s={o.status} label={ORDER_STATUS_LABEL[o.status as OrderStatus]} /></td><td className="num">{inr(o.total)}</td></tr>)}</tbody></table> : <p className="dim">No orders yet.</p>}<p><Link href="/account/orders">All orders →</Link></p></div>
          <div><h2>Open quotes</h2>{quotes.data?.length ? <table className="tbl"><tbody>{quotes.data.map((q) => <tr key={q.id}><td><Link href={`/account/quotes/${q.id}`}>{q.number}</Link></td><td>{q.valid_until ? "valid to " + new Date(q.valid_until).toLocaleDateString("en-IN") : ""}</td></tr>)}</tbody></table> : <p className="dim">No open quotes.</p>}<p><Link href="/account/quotes">All quotes and requests →</Link></p></div>
        </div>}
      </section>
    </main>
  );
}
