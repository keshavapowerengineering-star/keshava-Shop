import "server-only";
import { unstable_cache } from "next/cache";
import { getFullCatalog, type Catalog } from "./catalog";
import { listLowest } from "./pricing";

/** The catalogue the shop shows: only products that have at least one public list price, and only the
 *  categories and sub-categories that still have products. Products without a price stay in the database
 *  (Admin -> Prices) and appear again as soon as they get one.
 *  If no prices can be read at all (price lists not loaded yet, or the database is down), everything is shown
 *  rather than an empty shop. */
export const getCatalog = unstable_cache(async (): Promise<Catalog> => {
  const full = await getFullCatalog();
  let priced: Set<string>;
  try { priced = new Set(Object.keys(await listLowest())); }
  catch (e) { console.error("Prices could not be read; showing every product:", (e as Error).message); return full; }
  if (!priced.size) { console.error("No prices loaded yet (npm run load:prices); showing every product."); return full; }
  const products = full.products.filter((p) => priced.has(p.id));
  const subIds = new Set(products.map((p) => p.subcategory_id)), catIds = new Set(products.map((p) => p.category_id));
  return { categories: full.categories.filter((c) => catIds.has(c.id)), subcategories: full.subcategories.filter((s) => subIds.has(s.id)), products };
}, ["shop-catalog"], { revalidate: 300, tags: ["catalog", "prices"] });
