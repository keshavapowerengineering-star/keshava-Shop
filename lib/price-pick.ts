// Which price applies: pure functions shared by server and browser (unit-tested).
// A row is a price for (size option, brand); '' means "any size" / "any brand".
export type PRow = { o: string; b: string; p: number; m?: number | null };
export type Effective = { p: number; m: number | null; mine: boolean };

/** Most specific match first: size+brand, size, brand, then the catch-all row. */
export function pick(rows: PRow[] | undefined, opt: string, brand: string): PRow | null {
  if (!rows?.length) return null;
  for (const [o, b] of [[opt, brand], [opt, ""], ["", brand], ["", ""]] as const) {
    const r = rows.find((x) => x.o === o && x.b === b);
    if (r) return r;
  }
  return null;
}

/** Account price (if any) beats the public list price. When the account price is lower, the list price is shown struck through. */
export function effective(mine: PRow[] | undefined, list: PRow[] | undefined, opt: string, brand: string): Effective | null {
  const c = pick(mine, opt, brand), l = pick(list, opt, brand);
  if (c) return { p: c.p, m: l && l.p > c.p ? l.p : null, mine: true };
  if (l) return { p: l.p, m: l.m && l.m > l.p ? l.m : null, mine: false };
  return null;
}

/** Lowest price over every size x brand combination, for "from ₹…" on cards. */
export function lowest(mine: PRow[] | undefined, list: PRow[] | undefined, options: string[], brands: string[]): { e: Effective; varies: boolean } | null {
  const os = options.length ? options : [""], bs = brands.length ? brands : [""];
  const all: Effective[] = [];
  for (const o of os) for (const b of bs) { const e = effective(mine, list, o, b); if (e) all.push(e); }
  if (!all.length) return null;
  const e = all.reduce((a, x) => (x.p < a.p ? x : a));
  return { e, varies: new Set(all.map((x) => x.p)).size > 1 || all.length < os.length * bs.length };
}

export const withGst = (p: number, rate: number) => Math.round(p * (1 + rate / 100) * 100) / 100;
