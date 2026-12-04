"use client";
import Link from "next/link";
import { createContext, useContext, useEffect, useState } from "react";
import { loadQuote, saveQuote, quoteKey } from "@/lib/quote-list";

type PriceState = "loading" | "anon" | "nocompany" | "pending" | "approved";
type Prices = Record<string, Record<string, number>>; // product -> option ('' = any) -> price ex-GST
const Ctx = createContext<{ state: PriceState; prices: Prices }>({ state: "loading", prices: {} });

export const fmtINR = (n: number) => "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const priceOf = (p: Prices, id: string, opt: string) => p[id]?.[opt] ?? p[id]?.[""] ?? null;

/** Loads this customer's prices for the products on the page (none for visitors). */
export function PriceProvider({ ids, children }: { ids: string[]; children: React.ReactNode }) {
  const [v, setV] = useState<{ state: PriceState; prices: Prices }>({ state: "loading", prices: {} });
  const key = ids.join(",");
  useEffect(() => {
    let live = true;
    fetch(`/api/prices?ids=${encodeURIComponent(key)}`, { cache: "no-store" })
      .then((r) => r.json()).then((j) => live && setV({ state: j.state, prices: j.prices || {} }))
      .catch(() => live && setV({ state: "anon", prices: {} }));
    return () => { live = false; };
  }, [key]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}

/** Price line on product cards: "₹25.85 (+GST) /m" or "Price on request". */
export function PriceTag({ id, unit }: { id: string; unit: string }) {
  const { state, prices } = useContext(Ctx);
  if (state === "loading") return <span className="ptag dim">&nbsp;</span>;
  const all = state === "approved" ? Object.values(prices[id] || {}) : [];
  if (!all.length) return <span className="ptag dim">Price on request</span>;
  return <span className="ptag">{all.length > 1 ? <small>from </small> : null}{fmtINR(Math.min(...all))} <small>(+GST) / {unit}</small></span>;
}

function useQuoteToggle(name: string) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const sync = () => setOn(loadQuote().some((x) => x.n === name && !x.o));
    sync(); window.addEventListener("kp-rfq", sync);
    return () => window.removeEventListener("kp-rfq", sync);
  }, [name]);
  return on;
}

export function AddToQuote({ name, cat, unit, id, className = "btn" }: { name: string; cat: string; unit: string; id?: string; className?: string }) {
  const on = useQuoteToggle(name);
  return (
    <button type="button" className={className} aria-pressed={on} onClick={() => {
      const l = loadQuote().slice(); const i = l.findIndex((x) => x.n === name && !x.o);
      if (i > -1) l.splice(i, 1); else l.push({ n: name, c: cat, u: unit, q: "", id });
      saveQuote(l);
    }}>{on ? "Added to quote ✓" : "Add To Quote"}</button>
  );
}

/** Button at the foot of a product card. */
export function CardAction({ id, name, cat, unit, options }: { id: string; name: string; cat: string; unit: string; options: string[] }) {
  const { state, prices } = useContext(Ctx);
  const [msg, setMsg] = useState("");
  const priced = state === "approved" && Object.keys(prices[id] || {}).length > 0;
  if (!priced) return <AddToQuote name={name} cat={cat} unit={unit} id={id} />;
  if (options.length) return <Link className="btn" href={`/p/${id}`}>Select size</Link>;
  return <button type="button" className="btn" onClick={async () => {
    const r = await fetch("/api/cart", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ product_id: id, option: "", qty: 1, mode: "add" }) });
    if (r.ok) { setMsg("Added ✓"); window.dispatchEvent(new CustomEvent("kp-cart")); setTimeout(() => setMsg(""), 2000); }
    else setMsg((await r.json().catch(() => ({}))).error || "Could not add");
  }}>{msg || "Add To Cart"}</button>;
}

/** Product page: size chips + details (left/middle) and the buy box (right). */
export function ProductBuy({ id, name, cat, sub, unit, options, gst, pic, attrs, wa }: {
  id: string; name: string; cat: string; sub: string; unit: string; options: string[]; gst: number;
  pic: React.ReactNode; attrs: React.ReactNode; wa: string;
}) {
  const { state, prices } = useContext(Ctx);
  const [opt, setOpt] = useState(options[0] || "");
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState<React.ReactNode>("");
  const [busy, setBusy] = useState(false);
  const step = unit === "m" ? 10 : 1;
  const price = state === "approved" ? priceOf(prices, id, opt) : null;
  const ok = Number.isFinite(qty) && qty > 0;

  async function addCart() {
    if (!ok) { setMsg("Please enter a quantity."); return; }
    setBusy(true); setMsg("");
    const r = await fetch("/api/cart", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ product_id: id, option: opt, qty, mode: "add" }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setMsg(j.error || "Could not add to cart."); return; }
    window.dispatchEvent(new CustomEvent("kp-cart"));
    setMsg(<>Added to your cart. <Link href="/cart">Go to cart →</Link></>);
  }
  function addQuote() {
    const item = { n: name, c: cat, u: unit, q: ok ? String(qty) : "", id, o: opt || undefined };
    const l = loadQuote().slice(); const i = l.findIndex((x) => quoteKey(x) === quoteKey(item));
    if (i > -1) l[i] = item; else l.push(item);
    saveQuote(l);
    setMsg(<>Added to your quote list. <Link href="/quote">Open quote list →</Link></>);
  }

  return (
    <div className="pd">
      <div className="pd-main">
        {pic}
        <div className="pd-info">
          <span className="lab">{sub}</span>
          <h1>{name}{opt ? ` - ${opt}` : ""}</h1>
          <p className="sku">Code: &nbsp;KIS-{id.toUpperCase()}</p>
          {options.length > 0 && <><h4>Rating / size</h4>
            <div className="chips" role="group" aria-label="Rating / size">{options.map((o) => <button key={o} type="button" className="chip" aria-pressed={o === opt} onClick={() => { setOpt(o); setMsg(""); }}>{o}</button>)}</div></>}
          <a className="btn" href={wa}>Ask on WhatsApp</a>
          <div className="feats">
            <div><Glyph k="gst" />GST invoice, claim input credit</div>
            <div><Glyph k="truck" />Delivered to site across Odisha</div>
            <div><Glyph k="box" />Make as per your specification</div>
            <div><Glyph k="wrench" />Installation available</div>
          </div>
          {attrs}
        </div>
      </div>
      <aside className="buybox" aria-label="Buy">
        <div className="row"><span>Delivery: <b>Odisha &amp; all India</b></span><Link href="/quote">Bulk quote</Link></div>
        <p className="b">Unit: per {unit}{options.length ? ` · ${opt || "choose a size"}` : ""}</p>
        <label className="vh" htmlFor="qty">Quantity</label>
        <p style={{ margin: 0 }}>Select Quantity</p>
        <div className="qty">
          <button type="button" aria-label="Less" onClick={() => setQty((q) => Math.max(step === 10 ? 1 : 1, q - step))}>−</button>
          <input id="qty" type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} />
          <button type="button" aria-label="More" onClick={() => setQty((q) => q + step)}>+</button>
        </div>
        {state === "loading" ? <p className="price">&nbsp;</p>
          : price !== null ? <p className="price">{fmtINR(price)} <small>(+{gst}% GST) / {unit}</small>{ok && <span className="tot">{fmtINR(price * qty)} + GST for {qty} {unit}</span>}</p>
          : <p className="lognote"><b>Note:</b> {state === "anon" ? <>Please <Link href={`/login?next=/p/${id}`}>log in</Link> to view your personalised, account-specific prices.</>
            : state === "nocompany" ? <><Link href="/account/company">Add your company</Link> to get account-specific prices.</>
            : state === "pending" ? <>Your company account is awaiting approval; prices appear once approved.</>
            : <>Price on request for this item. Add it to your quote list and we will quote it.</>}</p>}
        {price !== null
          ? <><button type="button" className="btn solid big" disabled={busy} onClick={addCart}><CartGlyph /> Add to Cart</button><button type="button" className="btn" onClick={addQuote}>Add to Quote</button></>
          : <button type="button" className="btn solid big" onClick={addQuote}><CartGlyph /> Add to Quote</button>}
        <p className="pp-msg" role="status">{msg}</p>
      </aside>
    </div>
  );
}

function CartGlyph() {
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 3h3l2.6 12.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.1L21 7H6" /><circle cx="9.5" cy="20" r="1.4" /><circle cx="17.5" cy="20" r="1.4" /></svg>;
}
function Glyph({ k }: { k: "gst" | "truck" | "box" | "wrench" }) {
  const d = {
    gst: <><path d="M12 2l2.4 1.8 3-.2.9 2.9 2.5 1.7-1 2.8 1 2.8-2.5 1.7-.9 2.9-3-.2L12 22l-2.4-1.8-3 .2-.9-2.9-2.5-1.7 1-2.8-1-2.8 2.5-1.7.9-2.9 3 .2z" /><path d="M9 15l6-6M9.5 9.5h.01M14.5 14.5h.01" strokeWidth="2.2" /></>,
    truck: <><path d="M2 6h12v10H2zM14 9h4l3 3.5V16h-7" /><circle cx="6" cy="17.5" r="1.8" /><circle cx="17.5" cy="17.5" r="1.8" /></>,
    box: <><path d="M12 2l9 5v10l-9 5-9-5V7z" /><path d="M3 7l9 5 9-5M12 12v10" /></>,
    wrench: <path d="M14.7 6.3a4 4 0 0 0-5.4 5.1L3 17.7 6.3 21l6.3-6.3a4 4 0 0 0 5.1-5.4l-2.4 2.4-2.8-.6-.6-2.8z" />,
  }[k];
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
}

export function Tabs({ tabs }: { tabs: { label: string; body: React.ReactNode }[] }) {
  const [i, setI] = useState(0);
  return (
    <section className="pd-tabs">
      <div className="tb" role="tablist">{tabs.map((t, k) => <button key={t.label} role="tab" aria-selected={i === k} onClick={() => setI(k)}>{t.label}</button>)}</div>
      <div role="tabpanel">{tabs[i].body}</div>
    </section>
  );
}
