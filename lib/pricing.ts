import "server-only";
import { adminClient } from "./supabase/server";

export type PriceRow = { product_id: string; option: string; price: number; valid_until: string | null };

/** All current prices for a company (expired ones dropped). Server-side only. */
export async function companyPrices(companyId: string, productIds?: string[]): Promise<PriceRow[]> {
  let q = adminClient().from("customer_prices").select("product_id,option,price,valid_until").eq("company_id", companyId);
  if (productIds?.length) q = q.in("product_id", productIds);
  const { data, error } = await q;
  if (error) throw error;
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  return (data || []).filter((r) => !r.valid_until || r.valid_until >= today).map((r) => ({ ...r, price: Number(r.price) }));
}

/** Price for a product + chosen option: exact option first, then the "any option" price (''). */
export function pickPrice(rows: PriceRow[], productId: string, option: string): number | null {
  const exact = rows.find((r) => r.product_id === productId && r.option === option);
  if (exact) return exact.price;
  const any = rows.find((r) => r.product_id === productId && r.option === "");
  return any ? any.price : null;
}
