import { adminClient } from "@/lib/supabase/server";
import { ActionForm, Submit } from "@/components/form";
import { PriceMatrix } from "@/components/price-matrix";
import { ImportPrices } from "@/components/import-prices";
import { saveListPrices, applyDiscount } from "@/app/actions/admin";

export default async function ListPrices() {
  const db = adminClient();
  const [{ data: prods }, { data: cats }, { data: rows }] = await Promise.all([
    db.from("products").select("id,name,category_id,unit,options,brands,gst_rate,active").order("category_id").order("sort"),
    db.from("categories").select("id,name").order("sort"),
    db.from("list_prices").select("product_id,option,brand,price,mrp"),
  ]);
  const { data: subs } = await db.from("subcategories").select("id,name,category_id").order("sort");
  const brands = Array.from(new Set((rows || []).map((r) => r.brand))).sort();
  const priced = new Set((rows || []).map((r) => r.product_id)).size;
  return (
    <section className="sec">
      <div className="sec-head"><span className="lab">Prices</span><h1>List prices (shown to everyone)</h1>
        <p>Price per unit <b>before GST</b>; the shop shows it with GST added. {priced} of {prods?.length} products have a price; the rest show “Price on request”.
          “Any size” / “Any brand” apply wherever there is no more specific price. Companies with their own price list see their price instead. Add brands to a product on its Products page, or just import them.</p></div>
      <details className="imp"><summary><h2>Discount off list</h2></summary>
        <ActionForm action={applyDiscount} className="scope tight">
          <p>Sets the shop price to the list price less a %, with the list price shown struck through. Applies to the list prices already entered; 0% removes the discount.</p>
          <div className="row2">
            <div className="field"><label htmlFor="dbrand">Brand</label><select id="dbrand" name="brand">{brands.map((b) => <option key={b} value={b}>{b || "(any brand)"}</option>)}</select></div>
            <div className="field"><label htmlFor="dpct">Discount %</label><input id="dpct" name="pct" type="number" min={0} max={94} step="0.5" required /></div>
          </div>
          <div className="field"><label htmlFor="dscope">Products</label><select id="dscope" name="scope" defaultValue="all"><option value="all">All products of this brand</option>
            {cats?.map((c) => <optgroup key={c.id} label={c.name}><option value={`cat:${c.id}`}>All of {c.name}</option>{subs?.filter((x) => x.category_id === c.id).map((x) => <option key={x.id} value={`sub:${x.id}`}>{x.name}</option>)}</optgroup>)}
            <optgroup label="One product">{prods?.map((p) => <option key={p.id} value={`prod:${p.id}`}>{p.name}</option>)}</optgroup></select></div>
          <Submit confirm="Apply this discount? It changes the shop prices for the selection.">Apply discount</Submit>
        </ActionForm></details>
      <ImportPrices />
      <ActionForm action={saveListPrices} className="prices-form">
        <PriceMatrix cats={cats || []} prods={(prods || []).map((p) => ({ ...p, options: p.options as string[], brands: p.brands as string[], gst_rate: Number(p.gst_rate) }))} rows={(rows || []).map((r) => ({ ...r, price: Number(r.price), mrp: r.mrp === null ? null : Number(r.mrp) }))} withMrp />
        <div className="sticky-save"><Submit>Save list prices</Submit></div>
      </ActionForm>
    </section>
  );
}
