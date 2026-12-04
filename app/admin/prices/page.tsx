import { adminClient } from "@/lib/supabase/server";
import { ActionForm, Submit } from "@/components/form";
import { PriceMatrix } from "@/components/price-matrix";
import { ImportPrices } from "@/components/import-prices";
import { saveListPrices } from "@/app/actions/admin";

export default async function ListPrices() {
  const db = adminClient();
  const [{ data: prods }, { data: cats }, { data: rows }] = await Promise.all([
    db.from("products").select("id,name,category_id,unit,options,brands,gst_rate,active").order("category_id").order("sort"),
    db.from("categories").select("id,name").order("sort"),
    db.from("list_prices").select("product_id,option,brand,price,mrp"),
  ]);
  const priced = new Set((rows || []).map((r) => r.product_id)).size;
  return (
    <section className="sec">
      <div className="sec-head"><span className="lab">Prices</span><h1>List prices (shown to everyone)</h1>
        <p>Price per unit <b>before GST</b>; the shop shows it with GST added. {priced} of {prods?.length} products have a price; the rest show “Price on request”.
          “Any size” / “Any brand” apply wherever there is no more specific price. Companies with their own price list see their price instead. Add brands to a product on its Products page, or just import them.</p></div>
      <ImportPrices />
      <ActionForm action={saveListPrices} className="prices-form">
        <PriceMatrix cats={cats || []} prods={(prods || []).map((p) => ({ ...p, options: p.options as string[], brands: p.brands as string[], gst_rate: Number(p.gst_rate) }))} rows={(rows || []).map((r) => ({ ...r, price: Number(r.price), mrp: r.mrp === null ? null : Number(r.mrp) }))} withMrp />
        <div className="sticky-save"><Submit>Save list prices</Submit></div>
      </ActionForm>
    </section>
  );
}
