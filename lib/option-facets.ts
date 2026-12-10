// Quick filters for a product's catalogue numbers / sizes, worked out from what each one says: the price list's
// section ("g" in option_info), and details read from the catalogue number and its description (efficiency
// class, poles and speed, kW, breaker poles, curve, cores, size, rating, modules, frame).
// A filter is offered only when it tells the options apart: it must apply to at least 40% of them and have
// 2 to 60 values. Pure: used in the browser on the product page, and in tests.

export type OptionInfo = Record<string, { d?: string; k?: string; n?: string; g?: string }>;
export type Facet = { key: string; label: string; values: string[]; of: Record<string, string> };

const WORD: Record<string, string> = { one: "1", two: "2", three: "3", four: "4", six: "6", eight: "8" };
const num = (s: string) => Number(s.replace(/,/g, ""));
const trim0 = (s: string) => String(num(s));

type Rule = { key: string; label: string; read: (t: string, opt: string, motor: boolean) => string | undefined; sort?: "number" };

const RULES: Rule[] = [
  { key: "ie", label: "Efficiency", read: (t) => { const m = t.match(/\bIE\s?([1-4])\b/i); return m ? `IE${m[1]}` : undefined; } },
  { key: "speed", label: "Poles / speed", sort: "number", read: (t, _o, motor) => {
      if (!motor) return undefined;
      const m = t.match(/\b(two|four|six|eight|[2468])[\s-]*pole[\s,-]*(\d{3,4})\s*rpm/i) || t.match(/\b(two|four|six|eight|[2468])[\s-]*pole\b/i);
      if (!m) return undefined;
      const p = WORD[m[1].toLowerCase()] || m[1];
      return m[2] ? `${p} pole · ${m[2]} rpm` : `${p} pole`;
    } },
  { key: "kw", label: "Power", sort: "number", read: (t) => { const m = t.match(/(\d+(?:\.\d+)?)\s*kW\b/i); return m ? `${trim0(m[1])} kW` : undefined; } },
  { key: "poles", label: "Poles", sort: "number", read: (t, _o, motor) => {
      if (motor) return undefined;
      const m = t.match(/\b([1-4])\s*-?\s*pole\b/i) || t.match(/\b([1-4])P\b/);
      if (m) return `${m[1]} pole`;
      const w = t.match(/\b(SPN|SP|DP|TPN|TP|FP)\b/);
      return w ? ({ SP: "1 pole", SPN: "1 pole + N", DP: "2 pole", TP: "3 pole", TPN: "3 pole + N", FP: "4 pole" } as Record<string, string>)[w[1]] : undefined;
    } },
  { key: "curve", label: "Curve", read: (t) => {
      const m = t.match(/\b([BCDKZ])[\s-]*(?:curve|characteristics?)\b/i) || t.match(/\bcharacteristics?\s*:?\s*([BCDKZ])\b/i) || t.match(/\bwith\s+([BCDKZ])\s+char/i);
      return m ? `${m[1].toUpperCase()} curve` : undefined;
    } },
  { key: "cores", label: "Cores / pairs", sort: "number", read: (_t, o) => {
      const m = o.match(/^(\d+(?:\.\d)?)\s*C\b/) || o.match(/^(\d+)\s*(pair|triad)s?\b/i);
      return m ? (m[2] ? `${m[1]} ${m[2].toLowerCase()}${m[1] === "1" ? "" : "s"}` : `${m[1]} core`) : undefined;
    } },
  { key: "size", label: "Size", sort: "number", read: (t) => { const m = t.match(/(\d+(?:\.\d+)?)\s*sq\.?\s*mm/i); return m ? `${trim0(m[1])} sq mm` : undefined; } },
  { key: "amps", label: "Rating", sort: "number", read: (t) => {
      const m = t.match(/(?:^|[\s(-])(\d+(?:\.\d+)?)\s?A(?![a-zA-Z])/);
      return m && num(m[1]) > 0 && num(m[1]) <= 6300 ? `${trim0(m[1])} A` : undefined;
    } },
  { key: "modules", label: "Modules", sort: "number", read: (t) => { const m = t.match(/(\d+)\s*Modules?\b/i); const n = m ? String(parseInt(m[1], 10)) : ""; return m && n !== "0" ? `${n} module${n === "1" ? "" : "s"}` : undefined; } },
  { key: "frame", label: "Frame", sort: "number", read: (t) => { const m = t.match(/\bframe\s*(\d{2,3})\b/i); return m ? `Frame ${m[1]}` : undefined; } },
];

const byNumber = (a: string, b: string) => (parseFloat(a.replace(/^[^\d]*/, "")) - parseFloat(b.replace(/^[^\d]*/, ""))) || a.localeCompare(b);

/** The filters worth offering for these options, in a sensible order (section first). */
export function facetsFor(options: string[], info: OptionInfo = {}): Facet[] {
  if (options.length <= 16) return [];
  const out: Facet[] = [];
  const keep = (key: string, label: string, of: Record<string, string>, sort?: "number") => {
    const vals = [...new Set(Object.values(of))];
    if (vals.length < 2 || vals.length > 60 || Object.keys(of).length < options.length * 0.4) return;
    out.push({ key, label, of, values: sort === "number" ? vals.sort(byNumber) : vals });
  };
  // the price list's sections, in the order the list gives them
  const g: Record<string, string> = {};
  for (const o of options) if (info[o]?.g) g[o] = info[o].g!;
  keep("range", "Range", g);
  const text = (o: string) => `${o} ${info[o]?.d || ""} ${info[o]?.g || ""}`;
  const motor = options.filter((o) => /\brpm\b|\bpole\b.*\bkW\b|\bkW\b.*\bpole\b/i.test(text(o))).length >= options.length * 0.4;
  for (const r of RULES) {
    const of: Record<string, string> = {};
    for (const o of options) { const v = r.read(text(o), o, motor); if (v) of[o] = v; }
    // a filter that only repeats the sections adds nothing
    if (out.length && out[0].key === "range" && Object.keys(of).every((o) => Object.keys(of).filter((x) => g[x] === g[o]).every((x) => of[x] === of[o])) && new Set(Object.values(of)).size === new Set(Object.values(g)).size) continue;
    keep(r.key, r.label, of, r.sort);
  }
  return out.slice(0, 5);
}

/** The options that match every chosen filter value. */
export function filterOptions(options: string[], facets: Facet[], chosen: Record<string, string>): string[] {
  const active = facets.filter((f) => chosen[f.key]);
  return active.length ? options.filter((o) => active.every((f) => f.of[o] === chosen[f.key])) : options;
}

/** Options grouped under their price-list section, keeping the list's order; one unnamed group if there are none. */
export function groupBySection(options: string[], info: OptionInfo = {}): { name: string; options: string[] }[] {
  const groups: { name: string; options: string[] }[] = [];
  const at = new Map<string, number>();
  for (const o of options) {
    const name = info[o]?.g || "";
    if (!at.has(name)) { at.set(name, groups.length); groups.push({ name, options: [] }); }
    groups[at.get(name)!].options.push(o);
  }
  return groups;
}
