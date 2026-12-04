"use client";
import Link from "next/link";
import { createContext, useContext, useEffect, useState } from "react";
import { loadQuote, saveQuote, quoteKey } from "@/lib/quote-list";
import { effective, lowest, withGst, type Effective, type PRow } from "@/lib/price-pick";

type PriceState = "loading" | "anon" | "nocompany" | "pending" | "approved" | "suspended";
type Map = Record<string, PRow[]>;
type Ctx = { state: PriceState; list: Map; mine: Map };
const Ctx = createContext<Ctx>({ state: "loading", list: {}, mine: {} });

export const fmtINR = (n: number) => "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Loads prices for the products on the page: public list prices, plus account prices for approved companies. */
export function PriceProvider({ ids, children }: { ids: string[]; children: React.ReactNode }) {
  const [v, setV] = useState<Ctx>({ state: "loading", list: {}, mine: {} });
  const key = ids.join(",");
  useEffect(() => {
    let live = true;
    fetch(`/api/prices?ids=${encodeURIComponent(key)}`, { cache: "no-store" })
      .then((r) => r.json()).then((j) => live && setV({ state: j.state, list: j.list || {}, mine: j.mine || {} }))
      .catch(() => live && setV({ state: "anon", list: {}, mine: {} }));
    return () => { live = false; };
  }, [key]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}

/** "₹25.85 (incl GST)  ₹39.77  35% off" in the style of the cards. */
function PriceLine({ e, gst, unit, from }: { e: Effective; gst: number; unit: string; from?: boolean }) {
  const off = e.m ? Math.round((1 - e.p / e.m) * 100) : 0;
  return (
    <span className="ptag">
      {from && <small>from </small>}{fmtINR(withGst(e.p, gst))} <small>(incl GST)</small>
      {e.mine && <em className="mine">Your price</em>}
      <span className="pt2">{e.m ? <><s>{fmtINR(withGst(e.m, gst))}</s>{off > 0 && <b className="off">{off}% off</b>}</> : null}<span>{fmtINR(e.p)} + GST / {unit}</span></span>
    </span>
  );
}

export function PriceTag({ id, unit, gst, options, brands }: { id: string; unit: string; gst: number; options: string[]; brands: string[] }) {
  const { state, list, mine } = useContext(Ctx);
  if (state === "loading") return <span className="ptag dim">&nbsp;</span>;
  const lo = lowest(mine[id], list[id], options, brands);
  if (!lo) return <span className="ptag dim">Price on request</span>;
  return <PriceLine e={lo.e} gst={gst} unit={unit} from={lo.varies} />;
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
export function CardAction({ id, name, cat, unit, options, brands }: { id: string; name: string; cat: string; unit: string; options: string[]; brands: string[] }) {
  const { state, list, mine } = useContext(Ctx);
  const [msg, setMsg] = useState("");
  const priced = state !== "loading" && !!lowest(mine[id], list[id], options, brands);
  if (!priced) return <AddToQuote name={name} cat={cat} unit={unit} id={id} />;
  if (options.length || brands.length > 1) return <Link className="btn" href={`/p/${id}`}>Select options</Link>;
  if (state === "anon") return <Link className="btn" href={`/login?next=/p/${id}`}>Add To Cart</Link>;
  if (state === "nocompany") return <Link className="btn" href="/account/company">Add To Cart</Link>;
  return <button type="button" className="btn" onClick={async () => {
    const r = await fetch("/api/cart", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ product_id: id, option: "", brand: brands[0] || "", qty: 1, mode: "add" }) });
    if (r.ok) { setMsg("Added ✓"); window.dispatchEvent(new CustomEvent("kp-cart")); setTimeout(() => setMsg(""), 2000); }
    else setMsg((await r.json().catch(() => ({}))).error || "Could not add");
  }}>{msg || "Add To Cart"}</button>;
}

/** Product page: size chips + details (left/middle) and the buy box (right). */
export function ProductBuy({ id, name, cat, sub, unit, options, brands, gst, pic, attrs, wa }: {
  id: string; name: string; cat: string; sub: string; unit: string; options: string[]; brands: string[]; gst: number;
  pic: React.ReactNode; attrs: React.ReactNode; wa: string;
}) {
  const { state, list, mine } = useContext(Ctx);
  const [opt, setOpt] = useState(options[0] || "");
  const [brand, setBrand] = useState(brands[0] || "");
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState<React.ReactNode>("");
  const [busy, setBusy] = useState(false);
  const step = unit === "m" ? 10 : 1;
  const e = state === "loading" ? null : effective(mine[id], list[id], opt, brand);
  const price = e?.p ?? null;
  const ok = Number.isFinite(qty) && qty > 0;

  async function addCart() {
    if (!ok) { setMsg("Please enter a quantity."); return; }
    if (state === "anon") { window.location.href = `/login?next=/p/${id}`; return; }
    if (state === "nocompany") { setMsg(<>Please <Link href="/account/company">add your company</Link> first, for the GST invoice.</>); return; }
    setBusy(true); setMsg("");
    const r = await fetch("/api/cart", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ product_id: id, option: opt, brand, qty, mode: "add" }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setMsg(j.error || "Could not add to cart."); return; }
    window.dispatchEvent(new CustomEvent("kp-cart"));
    setMsg(<>Added to your cart. <Link href="/cart">Go to cart →</Link></>);
  }
  function addQuote() {
    const item = { n: brand ? `${name} (${brand})` : name, c: cat, u: unit, q: ok ? String(qty) : "", id, o: opt || undefined };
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
          <span className="lab">{brand || sub}</span>
          <h1>{name}{opt ? ` - ${opt}` : ""}</h1>
          <p className="sku">Code: &nbsp;KIS-{id.toUpperCase()}</p>
          {brands.length > 0 && <><h4>Brand</h4>
            <div className="chips" role="group" aria-label="Brand">{brands.map((b) => <button key={b} type="button" className="chip" aria-pressed={b === brand} onClick={() => { setBrand(b); setMsg(""); }}>{b}</button>)}</div></>}
          {options.length > 0 && options.length <= 16 && <><h4>Rating / size</h4>
            <div className="chips" role="group" aria-label="Rating / size">{options.map((o) => <button key={o} type="button" className="chip" aria-pressed={o === opt} onClick={() => { setOpt(o); setMsg(""); }}>{o}</button>)}</div></>}
          {options.length > 16 && <><h4><label htmlFor="optsel">Rating / size ({options.length} available)</label></h4>
            <select id="optsel" className="optsel" value={opt} onChange={(e) => { setOpt(e.target.value); setMsg(""); }}>
              {options.map((o) => { const x = effective(mine[id], list[id], o, brand); return <option key={o} value={o}>{o}{x ? ` — ${fmtINR(withGst(x.p, gst))} incl GST` : ""}</option>; })}
            </select></>}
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
        <p className="b">Unit: per {unit}{[opt, brand].filter(Boolean).length ? ` · ${[opt, brand].filter(Boolean).join(" · ")}` : ""}</p>
        <label className="vh" htmlFor="qty">Quantity</label>
        <p style={{ margin: 0 }}>Select Quantity</p>
        <div className="qty">
          <button type="button" aria-label="Less" onClick={() => setQty((q) => Math.max(step === 10 ? 1 : 1, q - step))}>−</button>
          <input id="qty" type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} />
          <button type="button" aria-label="More" onClick={() => setQty((q) => q + step)}>+</button>
        </div>
        {state === "loading" ? <p className="price">&nbsp;</p>
          : e ? <p className="price">{fmtINR(withGst(e.p, gst))} <small>(Incl GST)</small>{e.m ? <> <s className="mrp">{fmtINR(withGst(e.m, gst))}</s> <b className="off">{Math.round((1 - e.p / e.m) * 100)}% Off</b></> : null}
              <span className="tot">{fmtINR(e.p)} + {gst}% GST per {unit}{ok && qty !== 1 ? ` · ${fmtINR(withGst(e.p * qty, gst))} incl GST for ${qty} ${unit}` : ""}</span>
              {e.mine && <span className="tot mine">Your company&#8217;s price</span>}</p>
          : <p className="price na">Price on request</p>}
        {state === "anon" && <p className="lognote"><b>Note:</b> Please <Link href={`/login?next=/p/${id}`}>log in</Link> to view your personalised, account-specific prices.</p>}
        {state === "nocompany" && <p className="lognote"><b>Note:</b> <Link href="/account/company">Add your company</Link> to order and get account-specific prices.</p>}
        {state === "pending" && <p className="lognote"><b>Note:</b> Your company account is awaiting approval; account-specific prices appear once approved.</p>}
        {state === "approved" && price === null && <p className="lognote">Add it to your quote list and we will quote it.</p>}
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
