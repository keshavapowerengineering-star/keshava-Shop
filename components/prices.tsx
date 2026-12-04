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

/** Short price line on product cards. */
export function PriceTag({ id }: { id: string }) {
  const { state, prices } = useContext(Ctx);
  if (state === "loading") return <span className="ptag dim">&nbsp;</span>;
  if (state !== "approved") return <span className="ptag dim">Price on request</span>;
  const all = Object.values(prices[id] || {});
  if (!all.length) return <span className="ptag dim">Price on request</span>;
  const min = Math.min(...all);
  return <span className="ptag">{all.length > 1 ? "from " : ""}{fmtINR(min)} <small>+ GST</small></span>;
}

export function AddToQuote({ name, cat, unit, id, className = "btn add-q" }: { name: string; cat: string; unit: string; id?: string; className?: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const sync = () => setOn(loadQuote().some((x) => x.n === name && !x.o));
    sync(); window.addEventListener("kp-rfq", sync);
    return () => window.removeEventListener("kp-rfq", sync);
  }, [name]);
  return (
    <button type="button" className={className} aria-pressed={on} onClick={() => {
      const l = loadQuote().slice(); const i = l.findIndex((x) => x.n === name && !x.o);
      if (i > -1) l.splice(i, 1); else l.push({ n: name, c: cat, u: unit, q: "", id });
      saveQuote(l);
    }}>{on ? "Added ✓" : "Add to quote"}</button>
  );
}

/** Buy box on the product page: option + quantity, then cart (if priced for this customer) or quote list. */
export function BuyBox({ id, name, cat, unit, options, gst }: { id: string; name: string; cat: string; unit: string; options: string[]; gst: number }) {
  const { state, prices } = useContext(Ctx);
  const [opt, setOpt] = useState(options[0] || "");
  const [qty, setQty] = useState("1");
  const [msg, setMsg] = useState<React.ReactNode>("");
  const [busy, setBusy] = useState(false);
  const isJob = unit === "job";
  const price = state === "approved" && opt !== "__other" ? priceOf(prices, id, opt) : null;
  const q = Number(qty);
  const okQty = Number.isFinite(q) && q > 0;

  async function addCart() {
    if (!okQty) { setMsg("Please enter a quantity."); return; }
    setBusy(true); setMsg("");
    const r = await fetch("/api/cart", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ product_id: id, option: opt, qty: q, mode: "add" }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setMsg(j.error || "Could not add to cart."); return; }
    window.dispatchEvent(new CustomEvent("kp-cart"));
    setMsg(<>Added to your cart. <Link href="/cart">Go to cart →</Link></>);
  }
  function addQuote() {
    const o = opt === "__other" ? "" : opt;
    const l = loadQuote().slice(); const item = { n: name, c: cat, u: unit, q: okQty ? String(q) : "", id, o: o || undefined };
    const i = l.findIndex((x) => quoteKey(x) === quoteKey(item));
    if (i > -1) l[i] = item; else l.push(item);
    saveQuote(l);
    setMsg(<>Added to your quote list. <Link href="/quote">Open quote list →</Link></>);
  }

  return (
    <div className="pp-buy">
      {options.length > 0 && (
        <div className="field"><label htmlFor="pp-opt">Rating / size</label>
          <select id="pp-opt" value={opt} onChange={(e) => { setOpt(e.target.value); setMsg(""); }}>
            {options.map((o) => <option key={o} value={o}>{o}{state === "approved" && priceOf(prices, id, o) !== null ? ` — ${fmtINR(priceOf(prices, id, o)!)}` : ""}</option>)}
            <option value="__other">Other (state in quote notes)</option>
          </select></div>
      )}
      <div className="field"><label htmlFor="pp-qty">{isJob ? "Number of jobs" : "Quantity"} ({unit})</label>
        <input id="pp-qty" type="number" min="0" step={unit === "m" ? "0.5" : "1"} value={qty} inputMode="decimal" onChange={(e) => setQty(e.target.value)} /></div>
      <div className="pp-price" aria-live="polite">
        {state === "loading" ? <span className="dim">&nbsp;</span>
          : price !== null ? <><b>{fmtINR(price)}</b> per {unit} + {gst}% GST{okQty && <span className="dim"> · {fmtINR(price * q)} + GST for {q} {unit}</span>}</>
          : state === "anon" ? <>Price on request. <Link href={`/login?next=/p/${id}`}>Log in</Link> to see your company&#8217;s price.</>
          : state === "nocompany" ? <>Price on request. <Link href="/account/company">Register your company</Link> to get account prices.</>
          : state === "pending" ? <>Price on request. Your company account is awaiting approval.</>
          : <>Price on request for this item. Add it to your quote list and we will quote it.</>}
      </div>
      <div className="hero-cta">
        {price !== null && <button type="button" className="btn solid" disabled={busy} onClick={addCart}>Add to cart <span className="ar">→</span></button>}
        <button type="button" className={price !== null ? "btn" : "btn solid"} onClick={addQuote}>Add to quote{price === null && <span className="ar"> →</span>}</button>
      </div>
      <p className="pp-msg" role="status">{msg}</p>
    </div>
  );
}
