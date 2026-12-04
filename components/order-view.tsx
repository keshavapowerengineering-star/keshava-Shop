import { STATES } from "@/lib/gst";
import { inr } from "@/lib/money";

type Party = { name?: string; label?: string; gstin?: string | null; address: string; city: string; state_code: string; pincode: string; contact_name?: string | null; phone?: string | null };
type Item = { id: string; name: string; option: string; brand?: string; hsn: string; unit: string; qty: number; rate: number; gst_rate: number; taxable: number; tax: number };
type Order = { bill_to: Party; ship_to: Party; place_of_supply: string; subtotal: number; cgst: number; sgst: number; igst: number; total: number };

/** Order lines, GST split and the two addresses. Used by customer and admin order pages. */
export function OrderView({ o, items }: { o: Order; items: Item[] }) {
  const intra = Number(o.igst) === 0 && (Number(o.cgst) > 0 || o.place_of_supply === "21");
  const P = ({ t, p }: { t: string; p: Party }) => <div className="addr"><span className="lab">{t}</span><b>{p.name}{p.label ? ` — ${p.label}` : ""}</b><p>{p.address}<br />{p.city} {p.pincode}, {STATES[p.state_code]}{p.gstin ? <><br />GSTIN {p.gstin}</> : null}{p.contact_name || p.phone ? <><br />{[p.contact_name, p.phone].filter(Boolean).join(", ")}</> : null}</p></div>;
  return (
    <>
      <div className="addr-grid"><P t="Bill to" p={o.bill_to} /><P t="Ship to" p={o.ship_to} /></div>
      <table className="tbl"><thead><tr><th>Item</th><th>HSN</th><th className="num">Qty</th><th className="num">Rate</th><th className="num">Taxable</th><th className="num">GST</th></tr></thead>
        <tbody>{items.map((i) => <tr key={i.id}><td><b>{i.name}</b>{(i.option || i.brand) && <><br /><small className="dim">{[i.option, i.brand].filter(Boolean).join(" · ")}</small></>}</td><td>{i.hsn || "—"}</td><td className="num">{Number(i.qty)} {i.unit}</td><td className="num">{inr(i.rate)}</td><td className="num">{inr(i.taxable)}</td><td className="num">{inr(i.tax)}<br /><small className="dim">{Number(i.gst_rate)}%</small></td></tr>)}</tbody></table>
      <div className="totals"><div><span>Taxable value</span><b>{inr(o.subtotal)}</b></div>
        {intra ? <><div><span>CGST</span><b>{inr(o.cgst)}</b></div><div><span>SGST</span><b>{inr(o.sgst)}</b></div></> : <div><span>IGST</span><b>{inr(o.igst)}</b></div>}
        <div className="big"><span>Total</span><b>{inr(o.total)}</b></div></div>
    </>
  );
}
