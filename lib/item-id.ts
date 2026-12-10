// Keshava item ID: one per catalogue number / size of a product, per brand. Exactly 16 characters:
//
//   KIS-ABCP-7K3QF2X
//   │   │ │  └ 7 characters from the product, catalogue number / size and brand (FNV-1a hash), so the
//   │   │ │    same item always gets the same ID, on the site, in quotes and in the "Keshava priced items" sheet
//   │   │ └ category  (CP circuit protection, MC motor control, CB cables, ...)
//   │   └ brand       (AB ABB, SI Siemens, LG Legrand, ...)
//   └ Keshava Industrial Supplies
//
// The characters leave out I, O, 0 and 1, so an ID can be read out on the phone.
// scripts/item_id.py is the same rule in Python (for the sheet); tests/lib.test.ts checks that both agree
// and that no two items of the catalogue share an ID. Pure: used on the server and in the browser.

const BRAND: Record<string, string> = { ABB: "AB", Siemens: "SI", Legrand: "LG", Bonfiglioli: "BF", Polycab: "PC", Finolex: "FX" };
const CATEGORY: Record<string, string> = {
  "circuit-protection": "CP", "motor-control": "MC", cables: "CB", "cable-management": "CM", "wiring-devices": "WD",
  "metering-power-quality": "MP", lighting: "LT", "motors-pumps": "MO", fire: "FF", safety: "SF",
};
const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MASK = (1n << 64n) - 1n;

/** FNV-1a, 64-bit, over the UTF-8 bytes of `s`. */
function fnv1a64(s: string): bigint {
  let h = 0xcbf29ce484222325n;
  for (const b of new TextEncoder().encode(s)) { h ^= BigInt(b); h = (h * 0x100000001b3n) & MASK; }
  return h;
}

export const brandCode = (brand: string) => BRAND[brand] || "KS";   // KS: any brand / Keshava sourced
export const categoryCode = (categoryId: string) => CATEGORY[categoryId] || "GN";

export function itemId(productId: string, option: string, brand: string, categoryId: string): string {
  let h = fnv1a64(`${productId}|${option}|${brand}`), code = "";
  for (let i = 0; i < 7; i++) { code += CHARS[Number(h % 32n)]; h /= 32n; }
  return `KIS-${brandCode(brand)}${categoryCode(categoryId)}-${code}`;
}

export const ITEM_ID_RE = /^KIS-[A-Z]{4}-[A-HJ-NP-Z2-9]{7}$/;
