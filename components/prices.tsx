"use client";
import { itemId } from "@/lib/item-id";
import { brandImage } from "@/lib/brand-images";
import Link from "next/link";
import { Fragment, createContext, useContext, useEffect, useMemo, useState } from "react";
import { facetsFor, filterOptions, groupBySection } from "@/lib/option-facets";
import { loadQuote, saveQuote, quoteKey } from "@/lib/quote-list";
import { addGuest } from "@/lib/guest-cart";
import { effective, lowest, withGst, type Effective, type PRow } from "@/lib/price-pick";

type PriceState = "loading" | "public" | "unknown" | "anon" | "nocompany" | "pending" | "approved" | "suspended";   // unknown: the price check failed
type Map = Record<string, PRow[]>;
type Lo = Record<string, Effective & { varies: boolean }>;
type Ctx = { state: PriceState; list: Map; mine: Map; lo: Lo };
const Ctx = createContext<Ctx>({ state: "loading", list: {}, mine: {}, lo: {} });

export const fmtINR = (n: number) => "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Loads prices for the products on the page: public list prices, plus account prices for approved companies.
 *  `ids`: products whose every price is needed (the product page's own product); `cards`: products shown as cards,
 *  for which only the lowest price is fetched. */
export function PriceProvider({ ids = [], cards = [], initialList, initialLo, children }: {
  ids?: string[]; cards?: string[]; children: React.ReactNode;
  /** Public list prices already put into the page by the server, so they show at once ("public" state);
   *  the request below then adds what depends on the buyer (login state, account prices). */
  initialList?: Map; initialLo?: Lo;
}) {
  const known = !!(initialList && Object.keys(initialList).length) || !!(initialLo && Object.keys(initialLo).length);
  const [v, setV] = useState<Ctx>({ state: known ? "public" : "loading", list: initialList || {}, mine: {}, lo: initialLo || {} });
  const key = `ids=${encodeURIComponent(ids.join(","))}&lo=${encodeURIComponent(cards.join(","))}`;
  useEffect(() => {
    let live = true;
    fetch(`/api/prices?${key}`, { cache: "no-store" })
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((j) => live && setV({ state: j.state || "unknown", list: { ...initialList, ...j.list }, mine: j.mine || {}, lo: { ...initialLo, ...j.lo } }))
      // Do not assume "logged out" when the check fails (the cart itself then says what is needed), and keep the public prices.
      .catch(() => live && setV({ state: "unknown", list: initialList || {}, mine: {}, lo: initialLo || {} }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

/** Lowest price of a product for its card: from the card summary, else worked out from full price rows. */
function useLowest(id: string, options: string[], brands: string[]) {
  const c = useContext(Ctx);
  if (c.lo[id]) return { e: c.lo[id], varies: c.lo[id].varies };
  return lowest(c.mine[id], c.list[id], options, brands);
}

export function PriceTag({ id, unit, gst, options, brands }: { id: string; unit: string; gst: number; options: string[]; brands: string[] }) {
  const { state } = useContext(Ctx);
  const lo = useLowest(id, options, brands);
  if (state === "loading") return <span className="ptag dim">&nbsp;</span>;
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
export function CardAction({ id, name, cat, unit, options, brands, gst = 18, catId = "", photo = "", icon = "" }: { id: string; name: string; cat: string; unit: string; options: string[]; brands: string[]; gst?: number; catId?: string; photo?: string; icon?: string }) {
  const { state } = useContext(Ctx);
  const [msg, setMsg] = useState("");
  const lo = useLowest(id, options, brands);
  const priced = state !== "loading" && !!lo;
  if (!priced) return <AddToQuote name={name} cat={cat} unit={unit} id={id} />;
  if (options.length || brands.length > 1) return <Link className="btn" href={`/p/${id}`}>Select options</Link>;
  if (state === "anon" || state === "nocompany") return <button type="button" className="btn" onClick={() => {
    const brand = brands[0] || "", b = photo ? null : brandImage(brand);
    addGuest({ pid: id, option: "", brand, qty: 1, name, unit, gst, kid: itemId(id, "", brand, catId), pic: photo ? { src: photo } : b ? { src: b.src, logo: b.logo } : null, icon });
    setMsg("Added ✓"); setTimeout(() => setMsg(""), 2000);
  }}>{msg || "Add To Cart"}</button>;
  return <button type="button" className="btn" onClick={async () => {
    const res = await postCart({ product_id: id, option: "", brand: brands[0] || "", qty: 1, mode: "add" });
    if (res.ok) { setMsg("Added ✓"); window.dispatchEvent(new CustomEvent("kp-cart")); setTimeout(() => setMsg(""), 2000); }
    else if (res.status === 401) window.location.href = `/login?next=/p/${id}`;
    else setMsg(res.error);
  }}>{msg || "Add To Cart"}</button>;
}

/** POST /api/cart; never throws, always ends with a message to show. */
async function postCart(body: { product_id: string; option: string; brand: string; qty: number; mode: string }): Promise<{ ok: boolean; status: number; error: string }> {
  try {
    const r = await fetch("/api/cart", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({})) as { error?: string };
    return { ok: r.ok, status: r.status, error: j.error || (r.ok ? "" : `Could not add to cart (error ${r.status}). Please try again, or add it to your quote list.`) };
  } catch {
    return { ok: false, status: 0, error: "Could not reach the shop. Please check your internet connection and try again." };
  }
}

export type OptionInfo = Record<string, { d?: string; k?: string; n?: string; g?: string }>;   // g: the price list's section

/** Product page: size chips + details (left/middle) and the buy box (right). Products whose options are brand
 *  catalogue numbers (`info`) also get a searchable table of every catalogue number under the buy box. */
export function ProductBuy({ id, catId, hasPhoto, photo = "", icon = "", name, cat, sub, unit, options, brands, gst, pic, attrs, wa, info }: {
  id: string; catId: string; hasPhoto?: boolean; photo?: string; icon?: string; name: string; cat: string; sub: string; unit: string; options: string[]; brands: string[]; gst: number;
  pic: React.ReactNode; attrs: React.ReactNode; wa: string; info?: OptionInfo;
}) {
  const { state, list, mine } = useContext(Ctx);
  const [opt, setOpt] = useState(options[0] || "");
  const catNos = !!info && Object.keys(info).length > 0;
  const optLabel = catNos ? "Catalogue no." : "Rating / size";
  const [brand, setBrand] = useState(brands[0] || "");
  // catalogue lines open on the first catalogue number that has a price (the list's first rows are often headings)
  const [moved, setMoved] = useState(false);
  useEffect(() => {
    if (!catNos || moved || state === "loading") return;
    setMoved(true);
    const find = (new URLSearchParams(window.location.search).get("find") || "").toLowerCase();
    if (find && options.some((o) => o.toLowerCase() === find)) return;          // came from search with an exact number
    if (find.startsWith("kis-") && options.some((o) => (brands.length ? brands : [""]).some((b) => itemId(id, o, b, catId).toLowerCase() === find))) return;   // or with a Keshava item ID
    if (!find && effective(mine[id], list[id], opt, brand)) return;
    const words = find.split(/\s+/).filter(Boolean);
    const fits = (o: string) => words.every((w) => `${o} ${info?.[o]?.d || ""}`.toLowerCase().includes(w));
    const first = options.find((o) => fits(o) && effective(mine[id], list[id], o, brand)) || options.find((o) => effective(mine[id], list[id], o, brand));
    if (first) setOpt(first);
  }, [catNos, moved, state, mine, list, id, opt, brand, options, info, brands, catId]);
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState<React.ReactNode>("");
  const [busy, setBusy] = useState(false);
  const step = unit === "m" ? 10 : 1;
  const e = state === "loading" ? null : effective(mine[id], list[id], opt, brand);
  const price = e?.p ?? null;
  const ok = Number.isFinite(qty) && qty > 0;

  async function addCart() {
    if (!ok) { setMsg("Please enter a quantity."); return; }
    const addLocal = () => {   // visitors: kept in this browser, moved to the account's cart after login
      const b = photo ? null : brandImage(brand);
      addGuest({ pid: id, option: opt, brand, qty, name, unit, gst, kid: itemId(id, opt, brand, catId), pic: photo ? { src: photo } : b ? { src: b.src, logo: b.logo } : null, icon });
      setMsg(<>Added {qty} {unit} to your cart. <Link href="/cart">Go to cart →</Link></>);
    };
    if (state === "anon" || state === "nocompany") { addLocal(); return; }
    setBusy(true); setMsg("");
    const res = await postCart({ product_id: id, option: opt, brand, qty, mode: "add" });
    setBusy(false);
    if (res.status === 401) { addLocal(); return; }
    if (!res.ok) { setMsg(res.error); return; }
    window.dispatchEvent(new CustomEvent("kp-cart"));
    setMsg(<>Added {qty} {unit} to your cart. <Link href="/cart">Go to cart →</Link></>);
  }
  function addQuote() {
    const d = info?.[opt]?.d;
    const kid = itemId(id, opt, brand, catId);
    const item = { n: brand ? `${name} (${brand})` : name, c: cat, u: unit, q: ok ? String(qty) : "", id, o: `${opt ? (d ? `${opt} (${d.slice(0, 60)})` : opt) + " · " : ""}${kid}` };
    const l = loadQuote().slice(); const i = l.findIndex((x) => quoteKey(x) === quoteKey(item));
    if (i > -1) l[i] = item; else l.push(item);
    saveQuote(l);
    setMsg(<>Added to your quote list. <Link href="/quote">Open quote list →</Link></>);
  }

  useEffect(() => {   // arriving from a search for a Keshava item ID: pick that size and brand
    const f = (new URLSearchParams(window.location.search).get("find") || "").toUpperCase();
    if (!f.startsWith("KIS-")) return;
    for (const o of options.length ? options : [""]) for (const b of brands.length ? brands : [""])
      if (itemId(id, o, b, catId) === f) { setOpt(o); setBrand(b); return; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Quick filters (efficiency, poles, kW, curve, cores, size …) for long lists, worked out from the options themselves
  const facets = useMemo(() => facetsFor(options, info), [options, info]);
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const shownOpts = useMemo(() => filterOptions(options, facets, chosen), [options, facets, chosen]);
  const filtering = shownOpts.length !== options.length;
  function narrow(key: string, value: string) {
    const next = { ...chosen, [key]: value };
    if (!value) delete next[key];
    setChosen(next);
    const left = filterOptions(options, facets, next);
    if (left.length && !left.includes(opt)) { setOpt(left.find((o) => effective(mine[id], list[id], o, brand)) || left[0]); setMsg(""); }
  }

  function choose(o: string) {
    setOpt(o); setMsg("");
    document.getElementById("buy")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  return (<>
    <div className="pd">
      <div className="pd-main">
        {(() => {   // no photo of its own: the brand's image while that brand is chosen
          const b = hasPhoto ? undefined : brandImage(brand);
          // eslint-disable-next-line @next/next/no-img-element
          return b ? <div className="pd-pic"><img className={"photo brandpic" + (b.logo ? " brandlogo" : "")} src={b.src} alt={`${name}: ${b.alt}`} loading="eager" /><small>{brand} brand image. The exact catalogue number is confirmed in the quote or order.</small></div> : pic;
        })()}
        <div className="pd-info">
          <span className="lab">{brand || sub}</span>
          <h1>{name}{opt ? ` - ${opt}` : ""}</h1>
          <p className="sku">Code: &nbsp;KIS-{id.toUpperCase()}</p>
          {brands.length > 0 && <><h4>Brand</h4>
            <div className="chips" role="group" aria-label="Brand">{brands.map((b) => <button key={b} type="button" className="chip" aria-pressed={b === brand} onClick={() => { setBrand(b); setMsg(""); }}>{b}</button>)}</div></>}
          {options.length > 0 && options.length <= 16 && <><h4>{optLabel}</h4>
            <div className="chips" role="group" aria-label={optLabel}>{options.map((o) => <button key={o} type="button" className="chip" aria-pressed={o === opt} onClick={() => { setOpt(o); setMsg(""); }}>{o}</button>)}</div></>}
          {options.length > 16 && <>
            {facets.length > 0 && <div className="facets" role="group" aria-label={`Narrow down the ${options.length} ${optLabel.toLowerCase()}s`}>
              {facets.map((f) => <div className="facet" key={f.key}>
                <span className="fl" id={`fl-${f.key}`}>{f.label}</span>
                {f.values.length <= 6 && f.key !== "range"
                  ? <div className="fchips" role="group" aria-labelledby={`fl-${f.key}`}>
                      <button type="button" className="fchip" aria-pressed={!chosen[f.key]} onClick={() => narrow(f.key, "")}>All</button>
                      {f.values.map((v) => <button key={v} type="button" className="fchip" aria-pressed={chosen[f.key] === v} onClick={() => narrow(f.key, chosen[f.key] === v ? "" : v)}>{v}</button>)}
                    </div>
                  : <select className="fsel" aria-labelledby={`fl-${f.key}`} value={chosen[f.key] || ""} onChange={(e) => narrow(f.key, e.target.value)}>
                      <option value="">All</option>
                      {f.values.map((v) => <option key={v} value={v}>{v}</option>)}
                    </select>}
              </div>)}
              {filtering && <p className="fcount">{shownOpts.length ? <>{shownOpts.length} of {options.length} match</> : <>Nothing matches all of these</>} · <button type="button" className="linkbtn" onClick={() => setChosen({})}>Clear filters</button></p>}
            </div>}
            <h4><label htmlFor="optsel">{optLabel} ({filtering ? `${shownOpts.length} of ${options.length}` : `${options.length} available`})</label></h4>
            <select id="optsel" className="optsel" value={opt} onChange={(e) => { setOpt(e.target.value); setMsg(""); }}>
              {!shownOpts.includes(opt) && <option value={opt}>{opt}</option>}
              {(() => {
                const line = (o: string) => { const x = effective(mine[id], list[id], o, brand); const d = info?.[o]?.d; return <option key={o} value={o}>{o}{d ? ` · ${d.slice(0, 50)}` : ""}{x ? ` — ${fmtINR(withGst(x.p, gst))}` : ""}</option>; };
                const groups = groupBySection(shownOpts, info);
                return groups.length > 1 || groups[0]?.name ? groups.map((g) => <optgroup key={g.name || "-"} label={g.name || "Other"}>{g.options.map(line)}</optgroup>) : shownOpts.map(line);
              })()}
            </select>
            {catNos && <p className="optnote">{info?.[opt]?.d || "No description in the price list."}{info?.[opt]?.k ? ` · Std pack ${info[opt].k}` : ""}{info?.[opt]?.n ? ` · ${info[opt].n}` : ""}{" "}<a href="#catnos">{filtering ? `See the ${shownOpts.length} matching` : `See all ${options.length}`} →</a></p>}</>}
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
      <aside className="buybox" id="buy" aria-label="Buy">
        <div className="row"><span>Delivery: <b>Odisha &amp; all India</b></span><Link href="/quote">Bulk quote</Link></div>
        <p className="kid">Keshava item ID: <b>{itemId(id, opt, brand, catId)}</b></p>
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
        {state === "anon" && <p className="lognote"><b>Note:</b> You can add to the cart now and <Link href={`/login?next=/p/${id}`}>log in</Link> at checkout. Logging in also shows your account-specific prices.</p>}
        {state === "nocompany" && <p className="lognote"><b>Note:</b> <Link href="/account/company">Add your company</Link> to order and get account-specific prices.</p>}
        {state === "pending" && <p className="lognote"><b>Note:</b> Your company account is awaiting approval; account-specific prices appear once approved.</p>}
        {state === "approved" && price === null && <p className="lognote">Add it to your quote list and we will quote it.</p>}
        {price !== null
          ? <><button type="button" className="btn solid big" disabled={busy} onClick={addCart}><CartGlyph /> Add to Cart</button><button type="button" className="btn" onClick={addQuote}>Add to Quote</button></>
          : <button type="button" className="btn solid big" onClick={addQuote}><CartGlyph /> Add to Quote</button>}
        <p className="pp-msg" role="status">{msg}</p>
      </aside>
    </div>
    {catNos && <CatalogueTable id={id} catId={catId} options={shownOpts} total={options.length} info={info!} brand={brand} gst={gst} unit={unit} picked={opt} onPick={choose} />}
  </>);
}

/** Every catalogue number of a product line, searchable, with its price; "Choose" puts it in the buy box. */
function CatalogueTable({ id, catId, options, total, info, brand, gst, unit, picked, onPick }: {
  id: string; catId: string; options: string[]; total: number; info: OptionInfo; brand: string; gst: number; unit: string; picked: string; onPick: (o: string) => void;
}) {
  const { state, list, mine } = useContext(Ctx);
  const [q, setQ] = useState("");
  const [all, setAll] = useState(false);
  useEffect(() => {   // arriving from search: /p/<id>?find=3VA2116
    const f = new URLSearchParams(window.location.search).get("find");
    if (!f) return;
    setQ(f);
    const exact = options.find((o) => o.toLowerCase() === f.toLowerCase() || itemId(id, o, brand, catId) === f.toUpperCase());
    if (exact) onPick(exact);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const priced = (o: string) => !!(state !== "loading" && effective(mine[id], list[id], o, brand));
  // grouped under the price list's sections, in the list's order; within a section, numbers with a price first
  const hits = options.filter((o) => { const h = `${o} ${itemId(id, o, brand, catId)} ${info[o]?.d || ""} ${info[o]?.g || ""}`.toLowerCase(); return words.every((w) => h.includes(w)); });
  const rows = groupBySection(hits, info).flatMap((g) => g.options.map((o, i) => ({ o, i, p: priced(o) })).sort((a, b) => Number(b.p) - Number(a.p) || a.i - b.i).map((x) => x.o));
  const shown = all ? rows : rows.slice(0, 100);
  const sectioned = groupBySection(rows, info).some((g) => g.name);
  return (
    <section className="catnos" id="catnos" aria-labelledby="catnos-h">
      <div className="catnos-bar">
        <h2 id="catnos-h">{options.length === total ? "All catalogue numbers" : "Matching catalogue numbers"} <small>({options.length === total ? total : `${options.length} of ${total}`})</small></h2>
        <label className="vh" htmlFor="catq">Search catalogue numbers</label>
        <input id="catq" type="search" placeholder="Search by catalogue no., Keshava ID or words…" value={q} onChange={(e) => { setQ(e.target.value); setAll(false); }} />
      </div>
      <p className="note">Descriptions are as printed in the {brand || "brand"} price list. Please check the catalogue number against the {brand || "brand"} catalogue; we confirm it in the order or quote.</p>
      <div className="tablewrap"><table className="cattable">
        <thead><tr><th scope="col">Catalogue no.</th><th scope="col">Keshava ID</th><th scope="col">Description</th><th scope="col">Std pack</th><th scope="col" className="num">Price per {unit} (incl GST)</th><th scope="col"><span className="vh">Choose</span></th></tr></thead>
        <tbody>{shown.map((o, k) => {
          const e = state === "loading" ? null : effective(mine[id], list[id], o, brand);
          const head = sectioned && (k === 0 || (info[shown[k - 1]]?.g || "") !== (info[o]?.g || ""))
            ? <tr className="grp"><th colSpan={6} scope="colgroup">{info[o]?.g || "Other"}</th></tr> : null;
          return <Fragment key={o}>{head}<tr className={o === picked ? "on" : ""}>
            <td className="cn">{o}</td><td className="kidc">{itemId(id, o, brand, catId)}</td><td>{info[o]?.d || ""}{info[o]?.n ? <small className="dim"> ({info[o].n})</small> : null}</td><td>{info[o]?.k || ""}</td>
            <td className="num">{state === "loading" ? "" : e ? <>{fmtINR(withGst(e.p, gst))}{e.mine && <em className="mine"> Your price</em>}</> : <span className="dim">On request</span>}</td>
            <td><button type="button" className="btn sm" aria-label={`Choose ${o}`} onClick={() => onPick(o)}>{o === picked ? "Chosen ✓" : "Choose"}</button></td>
          </tr></Fragment>;
        })}</tbody>
      </table></div>
      {!rows.length && <p>No catalogue number matches{q ? ` “${q}”` : " these filters"}.{q && <> <button type="button" className="linkbtn" onClick={() => setQ("")}>Clear the search</button></>}</p>}
      {!all && rows.length > shown.length && <p><button type="button" className="btn" onClick={() => setAll(true)}>Show all {rows.length}</button></p>}
    </section>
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
