import Link from "next/link";
import { notFound } from "next/navigation";
import { adminClient } from "@/lib/supabase/server";
import { ActionForm, Submit } from "@/components/form";
import { savePrices, copyPrices } from "@/app/actions/admin";

export default async function Prices({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = adminClient();
  const [{ data: c }, { data: prods }, { data: cats }, { data: prices }, { data: others }] = await Promise.all([
    db.from("companies").select("id,name,status").eq("id", id).maybeSingle(),
    db.from("products").select("id,name,category_id,unit,options,gst_rate,active").order("category_id").order("sort"),
    db.from("categories").select("id,name").order("sort"),
    db.from("customer_prices").select("product_id,option,price,valid_until").eq("company_id", id),
    db.from("companies").select("id,name").neq("id", id).order("name"),
  ]);
  if (!c) notFound();
  const pm = new Map((prices || []).map((p) => [`${p.product_id}|${p.option}`, p]));
  const valid = prices?.find((p) => p.valid_until)?.valid_until || "";
  return (
    <section className="sec">
      <nav className="crumbs flat"><Link href="/admin/companies">Companies</Link><span>/</span><Link href={`/admin/companies/${c.id}`}>{c.name}</Link><span>/</span><b>Prices</b></nav>
      <div className="sec-head"><h1>Price list: {c.name}</h1><p>Prices per unit, <b>before GST</b>. “Any size” applies to every rating / size that has no price of its own. Leave a box empty for “price on request”.{c.status !== "approved" && " The customer sees these only once the company is approved."}</p></div>
      {!!others?.length && <ActionForm action={copyPrices} className="scope tight inline-form"><input type="hidden" name="company_id" value={c.id} />
        <div className="field"><label htmlFor="fc">Copy prices from</label><select id="fc" name="from_company" defaultValue=""><option value="">(choose a company)</option>{others.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></div>
        <div className="field"><label htmlFor="ad">Adjust by %</label><input id="ad" name="adjust_pct" type="number" step="0.1" defaultValue="0" /></div>
        <Submit className="btn" confirm="Copy prices? Existing prices for the same items are overwritten.">Copy</Submit></ActionForm>}
      <ActionForm action={savePrices} className="prices-form"><input type="hidden" name="company_id" value={c.id} />
        <div className="field" style={{ maxWidth: 260 }}><label htmlFor="vu">Prices valid until (optional)</label><input id="vu" name="valid_until" type="date" defaultValue={valid} /></div>
        {cats?.map((cat) => <details key={cat.id} open={prods?.some((p) => p.category_id === cat.id && (pm.has(`${p.id}|`) || (p.options as string[]).some((o) => pm.has(`${p.id}|${o}`))))}>
          <summary><h2>{cat.name}</h2></summary>
          <table className="tbl ptbl"><thead><tr><th>Product</th><th>Size / rating</th><th className="num">₹ per unit (ex-GST)</th></tr></thead><tbody>
            {prods?.filter((p) => p.category_id === cat.id).flatMap((p) => ["", ...(p.options as string[])].map((o, i) => {
              const cur = pm.get(`${p.id}|${o}`);
              return <tr key={p.id + o} className={(p.active ? "" : "off ") + (i === 0 ? "first" : "")}><td>{i === 0 ? <><b>{p.name}</b> <small className="dim">per {p.unit} · GST {Number(p.gst_rate)}%</small></> : ""}</td><td>{o || <i>Any size</i>}</td>
                <td className="num"><input name={`p|${p.id}|${o}`} defaultValue={cur ? String(Number(cur.price)) : ""} inputMode="decimal" aria-label={`Price for ${p.name} ${o || "any size"}`} /></td></tr>;
            }))}
          </tbody></table></details>)}
        <div className="sticky-save"><Submit>Save price list</Submit></div>
      </ActionForm>
    </section>
  );
}
