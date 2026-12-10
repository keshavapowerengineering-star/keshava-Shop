import "server-only";
import { unstable_cache } from "next/cache";
import { publicClient } from "./supabase/server";
import type { Category, Product, Subcategory } from "./types";
import bundled from "@/data/catalog-backup.json";

export type Catalog = { categories: Category[]; subcategories: Subcategory[]; products: Product[] };

type Bundled = { categories: { id: string; name: string; blurb: string; sort: number; art: string }[]; subcategories: Subcategory[];
  products: { id: string; category_id: string; subcategory_id: string; name: string; short: string; specs: [string, string][]; options: string[]; unit: string;
    icon?: string; icon_svg?: string; hsn: string; gst_rate: number; sort: number; popular: boolean; brands?: string[]; image_path?: string; image_credit?: string }[];
  icons: Record<string, string> };

/** A copy of the catalogue bundled with the app (data/catalog-backup.json, from `npm run backup:catalog`). Used only if the database cannot be reached
 *  (e.g. a paused free-tier project or a build without database access), so product pages never go blank. */
export function bundledCatalog(): Catalog {
  const b = bundled as unknown as Bundled;
  return {
    categories: b.categories.map(({ art, ...c }) => ({ ...c, art_svg: art })),
    subcategories: b.subcategories,
    products: b.products.map(({ icon, icon_svg, ...p }) => ({ ...p, icon_svg: icon_svg || b.icons[icon || "tag"] || b.icons.tag, active: true, brands: p.brands || [] })),
  };
}

/** Whole catalogue of active products, priced or not, cached for 5 minutes and refreshed when admin edits products.
 *  The shop's pages use getCatalog from lib/shop.ts instead, which leaves out products with no price. */
export const getFullCatalog = unstable_cache(async (): Promise<Catalog> => {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return bundledCatalog();
  try { return await loadFromDb(); }
  catch (e) { console.error("Catalogue from database failed, using bundled copy:", (e as Error).message); return bundledCatalog(); }
}, ["catalog"], { revalidate: 300, tags: ["catalog"] });

async function loadFromDb(): Promise<Catalog> {
  const sb = publicClient();
  const [c, s, p] = await Promise.all([
    sb.from("categories").select("*").order("sort"),
    sb.from("subcategories").select("*").order("sort"),
    sb.from("products").select("id,category_id,subcategory_id,name,short,specs,options,unit,icon_svg,hsn,gst_rate,sort,popular,active,brands,image_path,image_credit").eq("active", true).order("sort"),
  ]);
  if (c.error || s.error || p.error) throw new Error("Could not load catalogue: " + (c.error || s.error || p.error)?.message);
  if (!p.data?.length) throw new Error("no products in database (has supabase/seed.sql been run?)");
  return { categories: c.data as Category[], subcategories: s.data as Subcategory[], products: p.data as Product[] };
}

export { searchProducts } from "./search";

/** Description, standard pack and note of each catalogue number of a product ({} for ordinary products).
 *  Kept out of getCatalog so the cached catalogue stays small; cached per product. A failed read is not cached,
 *  so a short database hiccup does not hide the catalogue-number table for five minutes. */
const optionInfoCached = unstable_cache(async (pid: string): Promise<Record<string, { d?: string; k?: string; n?: string }>> => {
  const { data, error } = await publicClient().from("products").select("option_info").eq("id", pid).maybeSingle();
  if (error) throw new Error(error.message);   // e.g. migration 0003 not run yet
  return (data?.option_info as Record<string, { d?: string; k?: string; n?: string }>) || {};
}, ["option-info"], { revalidate: 300, tags: ["catalog"] });

export async function getOptionInfo(pid: string): Promise<Record<string, { d?: string; k?: string; n?: string }>> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return {};
  try { return await optionInfoCached(pid); }
  catch (e) { console.error("option_info:", (e as Error).message); return {}; }
}

/** The options of a product that a search matched (for catalogue numbers: "3VA2116" -> the 3VA lines' entries). */
export function optionHits(p: Product, q: string): string[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return p.options.filter((o) => { const l = o.toLowerCase(); return words.every((w) => l.includes(w)); });
}
