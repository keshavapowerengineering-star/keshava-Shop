"use client";
import { useMemo, useState } from "react";
import { useActionState } from "react";
import type { FormState } from "./form";

export type QProduct = { id: string; name: string; unit: string; hsn: string; gst_rate: number; options: string[]; brands: string[] };
type Line = { product_id: string; description: string; option: string; brand: string; hsn: string; unit: string; qty: string; rate: string; gst_rate: string };

const fmt = (n: number) => "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function QuoteBuilder({ action, products, initial, rfqId, companies, companyId }: {
  action: (s: FormState, f: FormData) => Promise<FormState>; products: QProduct[]; initial: Partial<Line>[];
  rfqId: string | null; companies: { id: string; name: string }[]; companyId: string | null;
}) {
  const blank: Line = { product_id: "", description: "", option: "", brand: "", hsn: "", unit: "nos", qty: "", rate: "", gst_rate: "18" };
  const [lines, setLines] = useState<Line[]>(initial.length ? initial.map((l) => ({ ...blank, ...l })) : [blank]);
  const [state, run] = useActionState(action, null);
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const set = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, k) => (k === i ? { ...l, ...patch } : l)));
  const pick = (i: number, pid: string) => {
    const p = byId.get(pid);
    set(i, p ? { product_id: pid, description: p.name, unit: p.unit, hsn: p.hsn, gst_rate: String(p.gst_rate), option: p.options[0] || "", brand: p.brands[0] || "" } : { product_id: "" });
  };
  const sub = lines.reduce((a, l) => a + (Number(l.qty) || 0) * (Number(l.rate) || 0), 0);
  const tax = lines.reduce((a, l) => a + (Number(l.qty) || 0) * (Number(l.rate) || 0) * (Number(l.gst_rate) || 0) / 100, 0);
  const in30 = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  return (
    <form action={run} className="scope qb">
      <input type="hidden" name="rfq_id" value={rfqId || ""} />
      <input type="hidden" name="lines" value={JSON.stringify(lines.map((l) => ({ ...l, qty: Number(l.qty), rate: Number(l.rate), gst_rate: Number(l.gst_rate), product_id: l.product_id || null })))} />
      <div className="row2"><div className="field"><label htmlFor="qc">Customer account (the quote appears in their account)</label>
        <select id="qc" name="company_id" defaultValue={companyId || ""}><option value="">(no account: send the PDF by WhatsApp / email)</option>{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div className="field"><label htmlFor="qv">Valid until</label><input id="qv" name="valid_until" type="date" defaultValue={in30} /></div></div>
      <div className="field"><label htmlFor="qd">Delivery</label><input id="qd" name="delivery" placeholder="e.g. 7–10 days from PO, to site" /></div>
      <table className="tbl qtbl"><thead><tr><th>Catalogue product</th><th>Description</th><th>Size</th><th>Brand</th><th>HSN</th><th>Qty</th><th>Unit</th><th>Rate ₹ (ex-GST)</th><th>GST %</th><th></th></tr></thead><tbody>
        {lines.map((l, i) => { const p = byId.get(l.product_id); return (
          <tr key={i}>
            <td><select value={l.product_id} onChange={(e) => pick(i, e.target.value)} aria-label="Catalogue product"><option value="">(free text)</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></td>
            <td><input value={l.description} onChange={(e) => set(i, { description: e.target.value })} aria-label="Description" required /></td>
            <td>{p?.options.length ? <select value={l.option} onChange={(e) => set(i, { option: e.target.value })} aria-label="Size"><option value="">—</option>{p.options.map((o) => <option key={o}>{o}</option>)}{l.option && !p.options.includes(l.option) && <option>{l.option}</option>}</select>
              : <input value={l.option} onChange={(e) => set(i, { option: e.target.value })} aria-label="Size" />}</td>
            <td>{p?.brands.length ? <select value={l.brand} onChange={(e) => set(i, { brand: e.target.value })} aria-label="Brand"><option value="">—</option>{p.brands.map((b) => <option key={b}>{b}</option>)}{l.brand && !p.brands.includes(l.brand) && <option>{l.brand}</option>}</select>
              : <input value={l.brand} onChange={(e) => set(i, { brand: e.target.value })} size={8} aria-label="Brand" />}</td>
            <td><input value={l.hsn} onChange={(e) => set(i, { hsn: e.target.value })} size={8} aria-label="HSN" /></td>
            <td><input value={l.qty} onChange={(e) => set(i, { qty: e.target.value })} inputMode="decimal" size={6} aria-label="Quantity" /></td>
            <td><input value={l.unit} onChange={(e) => set(i, { unit: e.target.value })} size={4} aria-label="Unit" /></td>
            <td><input value={l.rate} onChange={(e) => set(i, { rate: e.target.value })} inputMode="decimal" size={9} aria-label="Rate" /></td>
            <td><select value={l.gst_rate} onChange={(e) => set(i, { gst_rate: e.target.value })} aria-label="GST rate">{[0, 0.25, 3, 5, 12, 18, 28, 40].map((g) => <option key={g} value={g}>{g}</option>)}</select></td>
            <td><button type="button" className="rm" onClick={() => setLines((ls) => ls.filter((_, k) => k !== i))} aria-label="Remove line">×</button></td>
          </tr>); })}
      </tbody></table>
      <p><button type="button" className="btn" onClick={() => setLines((ls) => [...ls, blank])}>+ Add line</button></p>
      <div className="totals"><div><span>Taxable value</span><b>{fmt(sub)}</b></div><div><span>GST</span><b>{fmt(tax)}</b></div><div className="big"><span>Total</span><b>{fmt(sub + tax)}</b></div></div>
      <div className="field"><label htmlFor="qn">Notes printed on the quote (make, terms, freight…)</label><textarea id="qn" name="notes" rows={3} /></div>
      <div className="hero-cta"><button className="btn solid" type="submit" name="send" value="1">Save and send to customer</button><button className="btn" type="submit" name="send" value="0">Save as draft</button></div>
      {state?.error && <p className="notice err" role="alert">{state.error}</p>}
    </form>
  );
}
