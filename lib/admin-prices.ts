import "server-only";
import { adminClient } from "./supabase/server";
import { selectAll } from "./supabase/all";

/** Products with more options than this are brand catalogue lines (hundreds of catalogue numbers each):
 *  the admin price grids show them one at a time instead of all on one page. */
export const BIG = 40;

type P = { id: string; name: string; category_id: string; unit: string; options: string[]; brands: string[]; gst_rate: number; active: boolean };

/** What an admin price grid shows: the ordinary products, or one catalogue line (`show` = its product id). */
export async function gridData(company: string | null, show?: string) {
  const db = adminClient();
  const [prods, { data: cats }] = await Promise.all([
    selectAll<P>((a, b) => db.from("products").select("id,name,category_id,unit,options,brands,gst_rate,active").order("category_id").order("sort").order("id").range(a, b)),
    db.from("categories").select("id,name").order("sort"),
  ]);
  const lines = prods.filter((p) => p.options.length > BIG);
  const shown = show ? prods.filter((p) => p.id === show) : prods.filter((p) => p.options.length <= BIG);
  const ids = shown.map((p) => p.id);
  const rows = ids.length ? await selectAll<{ product_id: string; option: string; brand: string; price: number; mrp?: number | null; valid_until?: string | null }>((a, b) =>
    company
      ? db.from("customer_prices").select("product_id,option,brand,price,valid_until").eq("company_id", company).in("product_id", ids).order("id").range(a, b)
      : db.from("list_prices").select("product_id,option,brand,price,mrp").in("product_id", ids).order("id").range(a, b)) : [];
  return {
    cats: cats || [], lines: lines.map((p) => ({ id: p.id, name: p.name, n: p.options.length })),
    prods: shown.map((p) => ({ ...p, gst_rate: Number(p.gst_rate) })),
    rows: rows.map((r) => ({ ...r, price: Number(r.price), mrp: r.mrp == null ? null : Number(r.mrp) })),
  };
}
