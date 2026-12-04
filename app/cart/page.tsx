import Link from "next/link";
import type { Metadata } from "next";
import { requireBuyer } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/server";
import { priceFor, pricesFor } from "@/lib/pricing";
import { priceLines } from "@/lib/gst";
import { inr } from "@/lib/money";
import { CartQty } from "@/components/cart-line";

export const metadata: Metadata = { title: "Cart", robots: { index: false } };
export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<{ reordered?: string; skipped?: string }> };

export default async function Cart({ searchParams }: Props) {
  const me = await requireBuyer("/cart");
  const sp = await searchParams;
  const { data: cart } = await adminClient().from("cart_items").select("product_id,option,brand,qty,products(name,unit,gst_rate,active,icon_svg)").eq("user_id", me.userId).order("created_at");
  const prices = await pricesFor(me.company, (cart || []).map((c) => c.product_id));
  const rows = (cart || []).map((c) => {
    const p = c.products as unknown as { name: string; unit: string; gst_rate: number; active: boolean };
    const rate = p?.active ? priceFor(prices, c.product_id, c.option, c.brand) : null;
    return { ...c, p, rate, qty: Number(c.qty) };
  });
  const ok = rows.filter((r) => r.rate !== null);
  const est = priceLines(ok.map((r) => ({ qty: r.qty, rate: r.rate!, gst_rate: Number(r.p.gst_rate) })), me.company.state_code);
  return (
    <main id="main"><nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Supplies</Link><span>/</span><b>Cart</b></nav>
      <section className="sec"><div className="sec-head"><span className="lab">{me.company.name}</span><h1>Your cart</h1></div>
        {sp.reordered && <p className="notice okm">{sp.reordered} item(s) added back to your cart at today&#8217;s prices.{Number(sp.skipped) > 0 ? ` ${sp.skipped} item(s) have no current price; add them to your quote list from the product page.` : ""}</p>}
        {!rows.length ? <p>Your cart is empty. <Link href="/">Browse supplies</Link>.</p> : <>
          <table className="tbl cart"><thead><tr><th>Item</th><th>Quantity</th><th className="num">Rate</th><th className="num">Amount</th></tr></thead><tbody>
            {rows.map((r) => <tr key={r.product_id + r.option + r.brand} className={r.rate === null ? "bad" : ""}>
              <td><Link href={`/p/${r.product_id}`}><b>{r.p?.name || r.product_id}</b></Link>{(r.option || r.brand) && <><br /><small className="dim">{[r.option, r.brand].filter(Boolean).join(" · ")}</small></>}{r.rate === null && <><br /><small className="err">No price now. Please remove it and add it to your quote list.</small></>}</td>
              <td><CartQty pid={r.product_id} option={r.option} brand={r.brand} qty={r.qty} unit={r.p?.unit || ""} /></td>
              <td className="num">{r.rate !== null ? inr(r.rate) : "—"}</td><td className="num">{r.rate !== null ? inr(r.rate * r.qty) : "—"}</td></tr>)}
          </tbody></table>
          <div className="totals"><div><span>Subtotal</span><b>{inr(est.totals.subtotal)}</b></div><div><span>GST (estimate; final GST depends on the delivery state)</span><b>{inr(est.totals.cgst + est.totals.sgst + est.totals.igst)}</b></div><div className="big"><span>Estimated total</span><b>{inr(est.totals.total)}</b></div></div>
          <div className="hero-cta right">{ok.length === rows.length ? <Link className="btn solid" href="/checkout">Checkout <span className="ar">→</span></Link> : <span className="err">Remove items without a price to check out.</span>}<Link className="btn" href="/">Continue shopping</Link></div>
        </>}
      </section></main>
  );
}
