"use client";
// The quote list lives in the browser (localStorage "kp-rfq"), same format as the old static shop,
// so lists people had already started carry over.
export type QItem = { n: string; c: string; u: string; q: string; id?: string; o?: string };
const K = "kp-rfq";
let mem: QItem[] = [];

export function loadQuote(): QItem[] {
  try { const v = JSON.parse(localStorage.getItem(K) || "[]"); if (Array.isArray(v)) mem = v; } catch { /* storage blocked */ }
  return mem;
}
export function saveQuote(list: QItem[]) {
  mem = list;
  try { localStorage.setItem(K, JSON.stringify(list)); } catch { /* keep in memory */ }
  window.dispatchEvent(new CustomEvent("kp-rfq"));
}
export const quoteKey = (it: Pick<QItem, "n" | "o">) => it.n + (it.o ? " | " + it.o : "");
