import type { Product } from "./types";

// Words buyers use for the same thing: a search for any of the left-hand words also finds the right-hand ones.
const SYNONYMS: Record<string, string[]> = {
  breaker: ["mcb", "mccb", "acb", "circuit breaker"], elcb: ["rccb", "residual"], rcd: ["rccb", "rcbo"],
  db: ["distribution board"], dbs: ["distribution board"], spn: ["distribution board"], tpn: ["distribution board"],
  olr: ["overload"], overload: ["olr"], starter: ["dol", "star-delta", "soft starter", "mpcb"], dol: ["starter"],
  ats: ["transfer switch", "changeover"], changeover: ["transfer"], isolator: ["switch disconnector", "isolator"],
  spd: ["surge"], surge: ["spd"], hrc: ["fuse"], ct: ["current transformer"], mfm: ["multifunction meter"],
  kvar: ["capacitor"], apfc: ["capacitor"], capacitor: ["kvar"], wire: ["wire", "cable"], cable: ["cable", "wire"],
  armored: ["armoured"], frls: ["frls", "fr "], lan: ["lan", "cat-6", "structured cabling"], cat6: ["cat-6"],
  vdp: ["door entry"], intercom: ["door entry"], raceway: ["trunking"], trunking: ["raceway"],
  reducer: ["gearbox", "speed reducer"], gearbox: ["reducer"], light: ["light", "led"], fitting: ["light", "fitting"],
  earthing: ["earth"], grounding: ["earth"], lug: ["lug"], gland: ["gland"], pushbutton: ["push button"],
  indicator: ["indicating lamp", "pilot light"], selector: ["selector switch"], timer: ["timer", "time switch"],
};

/** A searched word as itself and without a plural ending (own), and with its trade synonyms (all). */
function forms(w: string): { own: string[]; all: string[] } {
  const own = new Set([w]);
  if (w.length > 4 && w.endsWith("es")) own.add(w.slice(0, -2));
  if (w.length > 3 && w.endsWith("s")) own.add(w.slice(0, -1));
  const all = new Set(own);
  for (const x of own) for (const syn of SYNONYMS[x] || []) all.add(syn);
  return { own: Array.from(own), all: Array.from(all) };
}

/** Products matching every word of a search (or one of its forms), best first: a word in the name counts most,
 *  then in the sub-category or category, then anywhere else (sizes, catalogue numbers, brands, specs). */
export function searchProducts(products: Product[], q: string, names?: { sub: Record<string, string>; cat: Record<string, string> }): Product[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const scored = products.map((p) => {
    const place = names ? `${names.sub[p.subcategory_id] || ""} ${names.cat[p.category_id] || ""}`.toLowerCase() : "";
    const hay = [p.name, p.short, p.unit, p.id, "kis-" + p.id, place, ...p.options, ...(p.brands || []), ...p.specs.flat()].join(" ").toLowerCase();
    const name = p.name.toLowerCase();
    let score = 0;
    for (const w of words) {
      const { own, all } = forms(w);
      if (!all.some((x) => hay.includes(x))) return { p, score: -1 };
      // the word itself in the name counts most; a synonym in the name, or the sub-category's name, less
      score += own.some((x) => name.includes(x)) ? 4 : all.some((x) => name.includes(x)) ? 2.5 : all.some((x) => place.includes(x)) ? 2 : 1;
    }
    return { p, score: score + (p.brands?.length ? 0 : 0.5) };   // on a tie, the any-brand product first
  });
  return scored.filter((x) => x.score > 0).sort((a, b) => b.score - a.score).map((x) => x.p);
}
