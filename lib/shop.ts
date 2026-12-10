import "server-only";
import { unstable_cache } from "next/cache";
import { getFullCatalog, type Catalog } from "./catalog";
import { listLowest } from "./pricing";

/** Only products with at least one public list price, and the categories and sub-categories that still have
 *  products. Throws when no prices can be read, so that case is never cached. */
const pricedCatalog = unstable_cache(async (): Promise<Catalog> => {
  const [full, lowest] = await Promise.all([getFullCatalog(), listLowest()]);
  const priced = new Set(Object.keys(lowest));
  if (!priced.size) throw new Error("no prices loaded yet (npm run load:prices)");
  const products = full.products.filter((p) => priced.has(p.id));
  const subIds = new Set(products.map((p) => p.subcategory_id)), catIds = new Set(products.map((p) => p.category_id));
  return { categories: full.categories.filter((c) => catIds.has(c.id)), subcategories: full.subcategories.filter((s) => subIds.has(s.id)), products };
}, ["shop-catalog"], { revalidate: 300, tags: ["catalog", "prices"] });

/** The catalogue the shop shows: products without a price are hidden. They stay in the database and in Admin,
 *  and appear as soon as they get a price (Admin -> Prices). If no prices can be read at all (price lists not
 *  loaded yet, or the database is down), every product is shown rather than an empty shop; that fallback is
 *  not cached, so hiding starts as soon as prices are there. */
export async function getCatalog(): Promise<Catalog> {
  try { return await pricedCatalog(); }
  catch (e) { console.error("Showing every product, because prices could not be read:", (e as Error).message); return getFullCatalog(); }
}
