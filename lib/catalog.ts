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

/** Whole public catalogue (about 90 rows), cached for 5 minutes and refreshed when admin edits products. */
export const getCatalog = unstable_cache(async (): Promise<Catalog> => {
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

export function searchProducts(products: Product[], q: string): Product[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const scored = products.map((p) => {
    const hay = [p.name, p.short, p.unit, p.id, "kis-" + p.id, ...p.options, ...(p.brands || []), ...p.specs.flat()].join(" ").toLowerCase();
    const name = p.name.toLowerCase();
    let score = 0;
    for (const w of words) {
      if (!hay.includes(w)) return { p, score: -1 };
      score += name.includes(w) ? 3 : 1;
    }
    return { p, score };
  });
  return scored.filter((x) => x.score > 0).sort((a, b) => b.score - a.score).map((x) => x.p);
}

/** Description, standard pack and note of each catalogue number of a product ({} for ordinary products).
 *  Kept out of getCatalog so the cached catalogue stays small; cached per product. */
export const getOptionInfo = unstable_cache(async (pid: string): Promise<Record<string, { d?: string; k?: string; n?: string }>> => {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return {};
  const { data, error } = await publicClient().from("products").select("option_info").eq("id", pid).maybeSingle();
  if (error) { console.error("option_info:", error.message); return {}; }   // e.g. migration 0003 not run yet
  return (data?.option_info as Record<string, { d?: string; k?: string; n?: string }>) || {};
}, ["option-info"], { revalidate: 300, tags: ["catalog"] });

/** The options of a product that a search matched (for catalogue numbers: "3VA2116" -> the 3VA lines' entries). */
export function optionHits(p: Product, q: string): string[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return p.options.filter((o) => { const l = o.toLowerCase(); return words.every((w) => l.includes(w)); });
}
