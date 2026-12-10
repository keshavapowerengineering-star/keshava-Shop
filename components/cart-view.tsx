"use client";
// The cart and checkout on one page: items on the left; delivery, payment and the GST breakdown on the right.
// "Pay now" places the order and opens the Cashfree payment window straight away.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { priceLines, STATES } from "@/lib/gst";
import { inr } from "@/lib/money";
import { placeOrder } from "@/app/actions/orders";
import { startPayment } from "@/app/actions/pay";

export type CartLine = {
  key: string; pid: string; name: string; option: string; brand: string; unit: string; qty: number;
  rate: number | null; gst: number; kid: string;
  pic: { src: string; logo?: boolean } | null; icon: string;
};
export type CartAddress = { id: string; label: string; address: string; city: string; pincode: string; state_code: string };

declare global { interface Window { Cashfree?: (o: { mode: string }) => { checkout: (o: { paymentSessionId: string; redirectTarget?: string }) => Promise<unknown> } } }
function loadCashfree(): Promise<void> {
  return new Promise((res, rej) => {
    if (window.Cashfree) return res();
    const s = document.createElement("script");
    s.src = "https://sdk.cashfree.com/js/v3/cashfree.js"; s.onload = () => res(); s.onerror = () => rej(new Error("Could not load the payment window."));
    document.head.appendChild(s);
  });
}

async function post(body: object): Promise<string> {
  try {
    const r = await fetch("/api/cart", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (r.ok) return "";
    return ((await r.json().catch(() => ({}))) as { error?: string }).error || `Could not update the cart (error ${r.status}).`;
  } catch { return "Could not reach the shop. Please check your connection."; }
}

export function CartView({ lines, addrs, credit, sandbox, online, needPhone, reordered }: {
  lines: CartLine[]; addrs: CartAddress[]; credit: number | null; sandbox: boolean; online: boolean; needPhone: boolean;
  reordered?: string;
}) {
  const router = useRouter();
  const [qty, setQty] = useState<Record<string, number>>(() => Object.fromEntries(lines.map((l) => [l.key, l.qty])));
  const [lineMsg, setLineMsg] = useState<Record<string, string>>({});
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [addr, setAddr] = useState(addrs[0]?.id || "");
  const [pm, setPm] = useState<"online" | "bank_transfer" | "credit">(online ? "online" : "bank_transfer");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  useEffect(() => { setQty(Object.fromEntries(lines.map((l) => [l.key, l.qty]))); }, [lines]);

  const live = lines.filter((l) => !gone.has(l.key));
  const priced = live.filter((l) => l.rate !== null);
  const state = addrs.find((a) => a.id === addr)?.state_code || "21";
  const totals = useMemo(() => priceLines(priced.map((l) => ({ qty: qty[l.key] ?? l.qty, rate: l.rate!, gst_rate: l.gst })), state).totals, [priced, qty, state]);
  const blocked = live.length !== priced.length;

  function change(l: CartLine, n: number) {
    if (!(n > 0)) return;
    const v = Math.round(n * 1000) / 1000;
    setQty((q) => ({ ...q, [l.key]: v }));
    clearTimeout(timers.current[l.key]);
    timers.current[l.key] = setTimeout(async () => {
      const e = await post({ product_id: l.pid, option: l.option, brand: l.brand, qty: v, mode: "set" });
      setLineMsg((m) => ({ ...m, [l.key]: e }));
      if (e) { setQty((q) => ({ ...q, [l.key]: l.qty })); return; }   // not saved: show the saved quantity again
      window.dispatchEvent(new CustomEvent("kp-cart")); router.refresh();
    }, 500);
  }
  async function remove(l: CartLine) {
    setGone((g) => new Set(g).add(l.key));
    const e = await post({ product_id: l.pid, option: l.option, brand: l.brand, qty: 0, mode: "remove" });
    if (e) { setGone((g) => { const n = new Set(g); n.delete(l.key); return n; }); setLineMsg((m) => ({ ...m, [l.key]: e })); return; }
    window.dispatchEvent(new CustomEvent("kp-cart")); router.refresh();
  }

  async function submit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (busy) return;
    setBusy(true); setErr("");
    Object.values(timers.current).forEach(clearTimeout);   // send any quantity still waiting, so the order has it
    for (const l of live) if ((qty[l.key] ?? l.qty) !== l.qty) await post({ product_id: l.pid, option: l.option, brand: l.brand, qty: qty[l.key], mode: "set" });
    const r = await placeOrder(new FormData(ev.currentTarget)).catch(() => ({ error: "Could not reach the shop. Please try again." }));
    if ("error" in r) { setErr(r.error); setBusy(false); return; }
    window.dispatchEvent(new CustomEvent("kp-cart"));
    if (!r.pay) { router.push(`/account/orders/${r.orderId}?placed=1`); return; }
    try {
      const s = await startPayment(r.orderId);
      if ("error" in s) throw new Error(s.error);
      await loadCashfree();
      await window.Cashfree!({ mode: s.mode }).checkout({ paymentSessionId: s.sessionId, redirectTarget: "_self" });
    } catch (e) {
      // the order is placed and the cart is empty: carry on on the order's payment page
      router.push(`/pay/${r.orderId}?e=${encodeURIComponent((e as Error).message || "The payment window did not open.")}`);
    }
  }

  if (!live.length) return (
    <div className="cart-empty">
      <svg viewBox="0 0 64 64" width="72" height="72" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 10h8l6 30a4 4 0 0 0 4 3h24a4 4 0 0 0 4-3l5-20H17" /><circle cx="26" cy="52" r="3" /><circle cx="46" cy="52" r="3" /></svg>
      <h2>Your cart is empty</h2>
      <p>Find what you need by category, or search by catalogue number or Keshava item ID.</p>
      <p><Link className="btn solid" href="/">Browse the catalogue</Link> <Link className="btn" href="/quote">Open your quote list</Link></p>
    </div>
  );

  const payLabel = pm === "online" ? `Pay ${inr(totals.total)} now` : "Place order";
  return (
    <form className="cart-grid" onSubmit={submit}>
      <div className="cart-items">
        {reordered && <p className="notice okm">{reordered}</p>}
        <div className="cart-head"><h2>{live.length} item{live.length === 1 ? "" : "s"}</h2><Link href="/">+ Add more items</Link></div>
        <ul className="cart-list">
          {live.map((l) => {
            const q = qty[l.key] ?? l.qty, step = 1;
            return <li key={l.key} className={"cart-line" + (l.rate === null ? " bad" : "")}>
              <Link href={`/p/${l.pid}`} className="cl-pic" tabIndex={-1} aria-hidden="true">
                {l.pic
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={l.pic.src} alt="" className={l.pic.logo ? "logo" : ""} loading="lazy" />
                  : <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: l.icon }} />}
              </Link>
              <div className="cl-main">
                <Link href={`/p/${l.pid}`} className="cl-name">{l.name}</Link>
                <p className="cl-meta">{[l.option, l.brand].filter(Boolean).join(" · ")}</p>
                <p className="cl-kid">Keshava ID <b>{l.kid}</b></p>
                {l.rate !== null
                  ? <p className="cl-rate">{inr(l.rate * (1 + l.gst / 100))} <small>incl GST per {l.unit} · {inr(l.rate)} + {l.gst}% GST</small></p>
                  : <p className="err">No price now. Please remove it and add it to your quote list.</p>}
                {lineMsg[l.key] && <p className="err" role="alert">{lineMsg[l.key]}</p>}
              </div>
              <div className="cl-side">
                <div className="stepper" role="group" aria-label={`Quantity of ${l.name}`}>
                  <button type="button" aria-label="Less" onClick={() => change(l, Math.max(step, q - step))} disabled={q <= step}>−</button>
                  <input type="number" inputMode="decimal" min="0" step="any" value={q} aria-label="Quantity" onChange={(e) => change(l, Number(e.target.value))} />
                  <button type="button" aria-label="More" onClick={() => change(l, q + step)}>+</button>
                </div>
                <small className="cl-unit">{l.unit}</small>
                <b className="cl-amt">{l.rate !== null ? inr(l.rate * q * (1 + l.gst / 100)) : "—"}</b>
                <button type="button" className="cl-rm" onClick={() => remove(l)}>Remove</button>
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

      <aside className="cart-sum" aria-label="Order summary and payment">
        <h2>Delivery &amp; payment</h2>
        <fieldset className="cs-block"><legend>Deliver to</legend>
          {addrs.length ? addrs.map((a) => <label key={a.id} className={"opt" + (addr === a.id ? " on" : "")}>
            <input type="radio" name="address_id" value={a.id} checked={addr === a.id} onChange={() => setAddr(a.id)} required />
            <span><b>{a.label}</b>{a.address}, {a.city} {a.pincode}, {STATES[a.state_code]}</span></label>)
            : <p className="err">Please <Link href="/account/company">add a delivery address</Link> first.</p>}
          {addrs.length > 0 && <Link className="cs-link" href="/account/company">+ Add another address</Link>}
        </fieldset>

        <fieldset className="cs-block"><legend>Payment</legend>
          <label className={"opt" + (pm === "online" ? " on" : "") + (online ? "" : " off")}>
            <input type="radio" name="payment_method" value="online" checked={pm === "online"} onChange={() => setPm("online")} disabled={!online} />
            <span><b>Pay online now</b>{online ? "UPI, cards or netbanking, through Cashfree" : "Not switched on yet: please choose bank transfer"}{online && sandbox && <em className="testtag">Test mode: no real money is taken</em>}
              {online && <span className="paylogos" aria-hidden="true"><i>UPI</i><i>VISA</i><i>RuPay</i><i>Mastercard</i><i>Netbanking</i></span>}</span></label>
          <label className={"opt" + (pm === "bank_transfer" ? " on" : "")}>
            <input type="radio" name="payment_method" value="bank_transfer" checked={pm === "bank_transfer"} onChange={() => setPm("bank_transfer")} />
            <span><b>Bank transfer (NEFT / RTGS)</b>Our bank details come with the order confirmation</span></label>
          {credit !== null && <label className={"opt" + (pm === "credit" ? " on" : "")}>
            <input type="radio" name="payment_method" value="credit" checked={pm === "credit"} onChange={() => setPm("credit")} />
            <span><b>Against invoice</b>Your account has {credit}-day credit terms</span></label>}
          {pm === "online" && needPhone && <div className="field"><label htmlFor="ph">Mobile number (for the payment)</label>
            <input id="ph" name="phone" inputMode="numeric" autoComplete="tel" pattern="[6-9][0-9]{9}" maxLength={10} placeholder="10-digit mobile" required /></div>}
        </fieldset>

        <details className="cs-block cs-more"><summary>Add a PO number or note</summary>
          <div className="field"><label htmlFor="po">Your PO number</label><input id="po" name="po_number" maxLength={80} /></div>
          <div className="field"><label htmlFor="nt">Notes for us</label><textarea id="nt" name="notes" rows={3} placeholder="Delivery window, gate pass, test certificates…" /></div>
        </details>

        <dl className="cs-totals">
          <div><dt>Items ({priced.length})</dt><dd>{inr(totals.subtotal)}</dd></div>
          {totals.intraState
            ? <><div><dt>CGST</dt><dd>{inr(totals.cgst)}</dd></div><div><dt>SGST</dt><dd>{inr(totals.sgst)}</dd></div></>
            : <div><dt>IGST</dt><dd>{inr(totals.igst)}</dd></div>}
          <div><dt>Delivery</dt><dd>Confirmed with the order</dd></div>
          <div className="grand"><dt>Total</dt><dd>{inr(totals.total)}</dd></div>
        </dl>
        <p className="cs-gst">{totals.intraState ? "Delivery in Odisha: CGST + SGST." : `Delivery to ${STATES[state] || "another state"}: IGST.`}</p>

        {err && <p className="notice err" role="alert">{err}</p>}
        <button type="submit" className="btn solid big cs-pay" disabled={busy || blocked || !addrs.length}>
          {busy ? (pm === "online" ? "Opening payment…" : "Placing order…") : payLabel}
        </button>
        {blocked && <p className="err">Remove the items without a price to continue.</p>}
        <p className="cs-note">{pm === "online" && <><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg> Secure payment by Cashfree. </>}
          By placing the order you agree to our <Link href="/terms">terms of sale</Link>.</p>
      </aside>
      <div className="cart-mbar" aria-hidden="true">
        <span>Total<b>{inr(totals.total)}</b></span>
        <button type="submit" className="btn solid" tabIndex={-1} disabled={busy || blocked || !addrs.length}>{busy ? "Please wait…" : pm === "online" ? "Pay now" : "Place order"}</button>
      </div>
    </form>
  );
}
