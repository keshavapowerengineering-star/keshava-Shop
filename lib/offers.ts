import "server-only";
import { unstable_cache } from "next/cache";
import { adminClient } from "./supabase/server";
import { listPrices } from "./pricing";
import { getCatalog } from "./shop";
import { imageUrl } from "./images";

export type Offer = {
  id: string; title: string; subtitle: string; badge: string; link: string; cta: string;
  theme: "teal" | "green" | "blue" | "amber" | "red" | "dark"; image_path: string;
  starts_on: string | null; ends_on: string | null; on_home: boolean; active: boolean; sort: number;
};
export const THEMES: Offer["theme"][] = ["teal", "green", "blue", "amber", "red", "dark"];

const todayIST = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const configured = () => !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

/** Every offer, for Admin -> Offers. */
export async function allOffers(): Promise<Offer[]> {
  if (!configured()) return [];
  const { data, error } = await adminClient().from("offers").select("*").order("sort").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []) as Offer[];
}

const liveCached = unstable_cache(async (): Promise<Offer[]> => {
  const { data, error } = await adminClient().from("offers").select("*").eq("active", true).order("sort").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []) as Offer[];
}, ["offers"], { revalidate: 300, tags: ["offers"] });

/** Offers switched on whose dates include today (IST). Never throws: no table yet, or no database, means none. */
export async function liveOffers(): Promise<Offer[]> {
  if (!configured()) return [];
  try {
    const t = todayIST();
    return (await liveCached()).filter((o) => (!o.starts_on || o.starts_on <= t) && (!o.ends_on || o.ends_on >= t));
  } catch (e) { console.error("Offers could not be read:", (e as Error).message); return []; }
}

export const offerImage = (o: Pick<Offer, "image_path">) => imageUrl(o.image_path);

/** "31 Dec 2026" */
export const showDate = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export type Saving = { id: string; pct: number; items: number };

/** The real discounts in the price lists: for each product on sale, the biggest saving off the brand's list price
 *  (shop price against the list's price, both before GST) and on how many sizes / catalogue numbers there is one.
 *  Biggest first. Also the best saving per brand. */
export const savings = unstable_cache(async (): Promise<{ products: Saving[]; brands: { brand: string; pct: number; items: number }[] }> => {
  const [list, { products }] = await Promise.all([listPrices(), getCatalog()]);
  const out: Saving[] = [];
  const brand = new Map<string, { pct: number; items: number }>();
  for (const p of products) {
    const opts = new Set(p.options);
    let pct = 0, items = 0;
    for (const r of list[p.id] || []) {
      if (!r.m || r.m <= r.p || (r.o && !opts.has(r.o))) continue;
      const d = Math.floor((1 - r.p / r.m) * 100);   // rounded down: never claim more than the real saving
      if (d < 1) continue;
      items++; pct = Math.max(pct, d);
      if (r.b) { const x = brand.get(r.b) || { pct: 0, items: 0 }; brand.set(r.b, { pct: Math.max(x.pct, d), items: x.items + 1 }); }
    }
    if (items) out.push({ id: p.id, pct, items });
  }
  out.sort((a, b) => b.pct - a.pct || b.items - a.items);
  return { products: out, brands: [...brand].map(([b, x]) => ({ brand: b, ...x })).sort((a, b) => b.pct - a.pct) };
}, ["savings"], { revalidate: 300, tags: ["prices", "catalog"] });

/** savings(), or nothing if prices cannot be read. */
export async function safeSavings() {
  if (!configured()) return { products: [], brands: [] };
  try { return await savings(); }
  catch (e) { console.error("Savings could not be worked out:", (e as Error).message); return { products: [], brands: [] }; }
}
