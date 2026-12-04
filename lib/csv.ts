/** One line from a CSV file or from cells pasted out of Excel (tab-separated). Handles "quoted, values". */
export function splitRow(l: string): string[] {
  if (l.includes("\t")) return l.split("\t").map((x) => x.trim());
  const out: string[] = []; let cur = "", q = false;
  for (let i = 0; i < l.length; i++) {
    const ch = l[i];
    if (ch === '"') { if (q && l[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
    else if (ch === "," && !q) { out.push(cur.trim()); cur = ""; }
    else cur += ch;
  }
  out.push(cur.trim());
  return out;
}
