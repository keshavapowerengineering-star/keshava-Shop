import "server-only";
import { adminClient } from "./supabase/server";
import { effective, type PRow } from "./price-pick";
import type { Company } from "./types";

export type PriceMap = Record<string, PRow[]>; // product id -> rows
const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);

/** Public list prices (everyone sees these). */
export async function listPrices(productIds?: string[]): Promise<PriceMap> {
  let q = adminClient().from("list_prices").select("product_id,option,brand,price,mrp");
  if (productIds?.length) q = q.in("product_id", productIds);
  const { data, error } = await q;
  if (error) throw error;
  const out: PriceMap = {};
  for (const r of data || []) (out[r.product_id] ||= []).push({ o: r.option, b: r.brand, p: Number(r.price), m: r.mrp === null ? null : Number(r.mrp) });
  return out;
}

/** Account prices for one company (only meaningful once the company is approved; expired rows dropped). */
export async function companyPrices(companyId: string, productIds?: string[]): Promise<PriceMap> {
  let q = adminClient().from("customer_prices").select("product_id,option,brand,price,valid_until").eq("company_id", companyId);
  if (productIds?.length) q = q.in("product_id", productIds);
  const { data, error } = await q;
  if (error) throw error;
  const out: PriceMap = {}, t = today();
  for (const r of data || []) if (!r.valid_until || r.valid_until >= t) (out[r.product_id] ||= []).push({ o: r.option, b: r.brand, p: Number(r.price) });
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
