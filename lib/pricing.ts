import "server-only";
import { unstable_cache } from "next/cache";
import { getFullCatalog } from "./catalog";
import { adminClient } from "./supabase/server";
import { selectAll } from "./supabase/all";
import { effective, lowest, type Effective, type PRow } from "./price-pick";
import type { Company, Product } from "./types";

export type PriceMap = Record<string, PRow[]>; // product id -> rows
const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);

/** Public list prices (everyone sees these). */
export async function listPrices(productIds?: string[]): Promise<PriceMap> {
  const db = adminClient();
  const data = await selectAll<{ product_id: string; option: string; brand: string; price: number; mrp: number | null }>((a, b) => {
    let q = db.from("list_prices").select("product_id,option,brand,price,mrp");
    if (productIds?.length) q = q.in("product_id", productIds);
    return q.order("id").range(a, b);
  });
  const out: PriceMap = {};
  for (const r of data) (out[r.product_id] ||= []).push({ o: r.option, b: r.brand, p: Number(r.price), m: r.mrp === null ? null : Number(r.mrp) });
  return out;
}

/** Account prices for one company (only meaningful once the company is approved; expired rows dropped). */
export async function companyPrices(companyId: string, productIds?: string[]): Promise<PriceMap> {
  const db = adminClient();
  const data = await selectAll<{ product_id: string; option: string; brand: string; price: number; valid_until: string | null }>((a, b) => {
    let q = db.from("customer_prices").select("product_id,option,brand,price,valid_until").eq("company_id", companyId);
    if (productIds?.length) q = q.in("product_id", productIds);
    return q.order("id").range(a, b);
  });
  const out: PriceMap = {}, t = today();
  for (const r of data) if (!r.valid_until || r.valid_until >= t) (out[r.product_id] ||= []).push({ o: r.option, b: r.brand, p: Number(r.price) });
  return out;
}

/** Both maps for a buyer (account prices only for approved companies). */
export async function pricesFor(company: Company | null, productIds: string[]) {
  const [list, mine] = await Promise.all([listPrices(productIds), company?.status === "approved" ? companyPrices(company.id, productIds) : Promise.resolve({} as PriceMap)]);
  return { list, mine };
}

/** The unit price (before GST) that applies to this buyer, or null for "price on request". */
export function priceFor(m: { list: PriceMap; mine: PriceMap }, productId: string, option: string, brand: string): number | null {
  return effective(m.mine[productId], m.list[productId], option, brand)?.p ?? null;
}

/** "From ₹…" for product cards: the lowest price per product, worked out here so a listing page does not
 *  download every catalogue number's price. `varies` = more than one price, or some options have none. */
export type Lowest = Record<string, Effective & { varies: boolean }>;
export function lowestFor(m: { list: PriceMap; mine: PriceMap }, products: Pick<Product, "id" | "options" | "brands">[]): Lowest {
  const out: Lowest = {};
  for (const p of products) {
    const lo = lowest(m.mine[p.id], m.list[p.id], p.options, p.brands || []);
    if (lo) out[p.id] = { ...lo.e, varies: lo.varies };
  }
  return out;
}

/** Lowest public list price of every product, cached for 5 minutes (and refreshed when admin changes prices). */
export const listLowest = unstable_cache(async (): Promise<Lowest> => {
  const [list, { products }] = await Promise.all([listPrices(), getFullCatalog()]);
  return lowestFor({ list, mine: {} }, products);
}, ["list-lowest"], { revalidate: 300, tags: ["prices", "catalog"] });

/** Lowest price per product for this buyer: the cached list figure, worked out again only for products where
 *  their company has account prices. */
export async function cardPrices(company: Company | null, ids: string[]): Promise<Lowest> {
  const want = new Set(ids);
  const base = await listLowest();
  const out: Lowest = {};
  for (const id of ids) if (base[id]) out[id] = base[id];
  if (company?.status !== "approved") return out;
  const mine = await companyPrices(company.id, ids);
  const own = Object.keys(mine).filter((id) => want.has(id));
  if (!own.length) return out;
  const [list, { products }] = await Promise.all([listPrices(own), getFullCatalog()]);
  return { ...out, ...lowestFor({ list, mine }, products.filter((p) => own.includes(p.id))) };
}

/** Public prices to put straight into a page (cards' lowest prices, a product's list prices), so they do not
 *  wait for the browser's own request. Never throws: without them the page simply loads prices as before. */
export async function pagePrices(cards: string[], full: string[] = []): Promise<{ initialLo: Lowest; initialList: PriceMap }> {
  try {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return { initialLo: {}, initialList: {} };
    const [base, list] = await Promise.all([cards.length ? listLowest() : Promise.resolve({} as Lowest), full.length ? listPrices(full) : Promise.resolve({} as PriceMap)]);
    const initialLo: Lowest = {};
    for (const id of cards) if (base[id]) initialLo[id] = base[id];
    return { initialLo, initialList: list };
  } catch (e) {
    console.error("Prices for the page could not be read:", (e as Error).message);
    return { initialLo: {}, initialList: {} };
  }
}
