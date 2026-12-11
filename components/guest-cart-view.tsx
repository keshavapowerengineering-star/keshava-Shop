"use client";
// The cart for visitors who are not logged in yet (or have no company yet). Items live in this browser;
// prices shown are the public list prices. Checkout needs a business account: after login the items move
// into the account's cart, where prices are checked again (and account prices apply once approved).
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { priceLines } from "@/lib/gst";
import { inr } from "@/lib/money";
import { effective, type PRow } from "@/lib/price-pick";
import { loadGuestCart, saveGuestCart, gKey, type GItem } from "@/lib/guest-cart";

export function GuestCartView({ state }: { state: "anon" | "nocompany" }) {
  const [items, setItems] = useState<GItem[] | null>(null);
  const [list, setList] = useState<Record<string, PRow[]> | null>(null);
  useEffect(() => {
    const sync = () => setItems(loadGuestCart().slice());
    sync(); window.addEventListener("kp-cart", sync); window.addEventListener("storage", sync);
    return () => { window.removeEventListener("kp-cart", sync); window.removeEventListener("storage", sync); };
  }, []);
  const ids = useMemo(() => [...new Set((items || []).map((i) => i.pid))].sort().join(","), [items]);
  useEffect(() => {
    if (!ids) { setList({}); return; }
    let live = true;
    const all = ids.split(",");
    Promise.all(Array.from({ length: Math.ceil(all.length / 20) }, (_, k) =>   // the price service takes 20 products at a time
      fetch(`/api/prices?ids=${encodeURIComponent(all.slice(k * 20, k * 20 + 20).join(","))}`, { cache: "no-store" }).then((r) => r.json()).then((j) => j.list || {})))
      .then((parts) => live && setList(Object.assign({}, ...parts)))
      .catch(() => live && setList({}));
    return () => { live = false; };
  }, [ids]);

  const next = encodeURIComponent("/cart");
  if (items === null) return <p className="cart-loading">Loading your cart…</p>;
  if (!items.length) return (
    <div className="cart-empty">
      <svg viewBox="0 0 64 64" width="72" height="72" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 10h8l6 30a4 4 0 0 0 4 3h24a4 4 0 0 0 4-3l5-20H17" /><circle cx="26" cy="52" r="3" /><circle cx="46" cy="52" r="3" /></svg>
      <h2>Your cart is empty</h2>
      <p>Find what you need by category, or search by catalogue number or Keshava item ID.</p>
      <p><Link className="btn solid" href="/">Browse the catalogue</Link> {state === "anon" && <Link className="btn" href={`/login?next=${next}`}>Log in to see your saved cart</Link>}</p>
    </div>
  );

  const rate = (i: GItem) => list ? (effective(undefined, list[i.pid], i.option, i.brand)?.p ?? null) : undefined;
  const priced = items.filter((i) => typeof rate(i) === "number");
  const totals = priceLines(priced.map((i) => ({ qty: i.qty, rate: rate(i) as number, gst_rate: i.gst })), "21").totals;
  const setQty = (i: GItem, n: number) => { if (n > 0) saveGuestCart(items.map((x) => gKey(x) === gKey(i) ? { ...x, qty: Math.round(n * 1000) / 1000 } : x)); };
  const remove = (i: GItem) => saveGuestCart(items.filter((x) => gKey(x) !== gKey(i)));

  return (
    <div className="cart-grid">
      <div className="cart-items">
        <div className="cart-head"><h2>{items.length} item{items.length === 1 ? "" : "s"}</h2><Link href="/">+ Add more items</Link></div>
        <ul className="cart-list">
          {items.map((i) => {
            const r = rate(i);
            return <li key={gKey(i)} className={"cart-line" + (r === null ? " bad" : "")}>
              <Link href={`/p/${i.pid}`} className="cl-pic" tabIndex={-1} aria-hidden="true">
                {i.pic
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={i.pic.src} alt="" className={i.pic.logo ? "logo" : ""} loading="lazy" />
                  : <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: i.icon || "" }} />}
              </Link>
              <div className="cl-main">
                <Link href={`/p/${i.pid}`} className="cl-name">{i.name}</Link>
                <p className="cl-meta">{[i.option, i.brand].filter(Boolean).join(" · ")}</p>
                <p className="cl-kid">Keshava ID <b>{i.kid}</b></p>
                {r === undefined ? <p className="cl-rate dim">Checking price…</p>
                  : r !== null ? <p className="cl-rate">{inr(r * (1 + i.gst / 100))} <small>incl GST per {i.unit} · {inr(r)} + {i.gst}% GST</small></p>
                  : <p className="err">No price now. Please remove it and add it to your quote list.</p>}
              </div>
              <div className="cl-side">
                <div className="stepper" role="group" aria-label={`Quantity of ${i.name}`}>
                  <button type="button" aria-label="Less" onClick={() => setQty(i, Math.max(1, i.qty - 1))} disabled={i.qty <= 1}>−</button>
                  <input type="number" inputMode="decimal" min="0" step="any" value={i.qty} aria-label="Quantity" onChange={(e) => setQty(i, Number(e.target.value))} />
                  <button type="button" aria-label="More" onClick={() => setQty(i, i.qty + 1)}>+</button>
                </div>
                <small className="cl-unit">{i.unit}</small>
                <b className="cl-amt">{typeof r === "number" ? inr(r * i.qty * (1 + i.gst / 100)) : "—"}</b>
                <button type="button" className="cl-rm" onClick={() => remove(i)}>Remove</button>
              </div>
            </li>;
          })}
        </ul>
        <ul className="cart-trust">
          <li><b>GST invoice</b> in your company&#8217;s name: claim input credit</li>
          <li><b>Genuine brands</b> from authorised channels</li>
          <li><b>Delivered to site</b> across Odisha, and shipped India-wide</li>
        </ul>
      </div>

      <aside className="cart-sum" aria-label="Order summary">
        <h2>Order summary</h2>
        <dl className="cs-totals">
          <div><dt>Items ({priced.length})</dt><dd>{inr(totals.subtotal)}</dd></div>
          <div><dt>GST</dt><dd>{inr(totals.cgst + totals.sgst)}</dd></div>
          <div><dt>Delivery</dt><dd>Confirmed with the order</dd></div>
          <div className="grand"><dt>Estimated total</dt><dd>{inr(totals.total)}</dd></div>
        </dl>
        <p className="cs-gst">At list prices, for delivery in Odisha. Your account prices and the exact GST (CGST + SGST or IGST) show at checkout.</p>
        {state === "anon" ? <>
          <Link className="btn solid big cs-pay" href={`/login?next=${next}`}>Log in to check out</Link>
          <p className="cs-note">New here? <Link href={`/signup?next=${next}`}>Open a business account</Link>: it takes a minute, and your cart comes with you.</p>
        </> : <>
          <Link className="btn solid big cs-pay" href="/account/company">Add your company to check out</Link>
          <p className="cs-note">We need your company name and GSTIN for the GST invoice. Your cart stays here meanwhile.</p>
        </>}
      </aside>
      <div className="cart-mbar" aria-hidden="true">
        <span>Estimated total<b>{inr(totals.total)}</b></span>
        <Link className="btn solid" tabIndex={-1} href={state === "anon" ? `/login?next=${next}` : "/account/company"}>{state === "anon" ? "Log in to check out" : "Add company"}</Link>
      </div>
    </div>
  );
}
