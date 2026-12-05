import { requireStaff } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/server";
import { ActionForm, Submit } from "@/components/form";
import { PriceMatrix } from "@/components/price-matrix";
import { ImportPrices } from "@/components/import-prices";
import { saveListPrices, applyDiscount } from "@/app/actions/admin";
import { gridData } from "@/lib/admin-prices";
import { LinePicker } from "@/components/line-picker";

export default async function ListPrices({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  await requireStaff();   // the layout also checks, but a page can be fetched on its own
  const show = (await searchParams).show?.slice(0, 61);
  const db = adminClient();
  const [{ prods: shown, lines, cats, rows }, { data: prods }, { data: subs }, { data: sum }] = await Promise.all([
    gridData(null, show),
    db.from("products").select("id,name").order("category_id").order("sort"),
    db.from("subcategories").select("id,name,category_id").order("sort"),
    db.rpc("list_price_summary"),
  ]);
  const { brands = [], priced = 0 } = (sum || {}) as { brands?: string[]; priced?: number };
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
      <LinePicker base="/admin/prices" lines={lines} show={show} />
      <ActionForm action={saveListPrices} className="prices-form">
        <PriceMatrix cats={cats} prods={shown} rows={rows} withMrp />
        <div className="sticky-save"><Submit>Save list prices</Submit></div>
      </ActionForm>
    </section>
  );
}
