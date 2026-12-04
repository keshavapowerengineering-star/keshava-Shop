// Price grid for admin: one block per category, a row per size (plus "any size"), a column per brand (plus "any brand").
// Inputs are named  p|<product>|<size>|<brand>  (and  m|…  for MRP when withMrp).
type Prod = { id: string; name: string; category_id: string; unit: string; options: string[]; brands: string[]; gst_rate: number; active: boolean };
type Row = { product_id: string; option: string; brand: string; price: number; mrp?: number | null };

export function PriceMatrix({ cats, prods, rows, withMrp }: { cats: { id: string; name: string }[]; prods: Prod[]; rows: Row[]; withMrp?: boolean }) {
  const pm = new Map(rows.map((r) => [`${r.product_id}|${r.option}|${r.brand}`, r]));
  const has = (p: Prod) => rows.some((r) => r.product_id === p.id);
  return <>{cats.map((cat) => {
    const ps = prods.filter((p) => p.category_id === cat.id);
    if (!ps.length) return null;
    return (
      <details key={cat.id} open={ps.some(has)}>
        <summary><h2>{cat.name}</h2> <small className="dim">{ps.filter(has).length}/{ps.length} priced</small></summary>
        {ps.map((p) => { const bs = ["", ...p.brands]; return (
          <table key={p.id} className={"tbl ptbl" + (p.active ? "" : " off")}>
            <thead><tr><th style={{ width: "34%" }}><b>{p.name}</b><br /><small className="dim">per {p.unit} · GST {Number(p.gst_rate)}% · ex-GST ₹</small></th>
              {bs.map((b) => <th key={b} className="num">{b || "Any brand"}</th>)}</tr></thead>
            <tbody>{["", ...p.options].map((o) => <tr key={o}><td>{o || <i>Any size</i>}</td>
              {bs.map((b) => { const k = `${p.id}|${o}|${b}`, cur = pm.get(k); return (
                <td key={b} className="num"><input name={`p|${k}`} defaultValue={cur ? String(Number(cur.price)) : ""} inputMode="decimal" placeholder="price" aria-label={`Price ${p.name} ${o || "any size"} ${b || "any brand"}`} />
                  {withMrp && <input name={`m|${k}`} className="mrpin" defaultValue={cur?.mrp ? String(Number(cur.mrp)) : ""} inputMode="decimal" placeholder="MRP (opt.)" aria-label={`MRP ${p.name} ${o || "any size"} ${b || "any brand"}`} />}</td>); })}
            </tr>)}</tbody>
          </table>); })}
      </details>);
  })}</>;
}
