"use client";
// Cart for visitors who are not logged in (or have no company yet). It lives in the browser
// (localStorage "kp-cart"). After login it is moved into the account's cart (mergeGuestCart), where the
// server checks every item and price again; nothing here is trusted.
import { loadQuote, saveQuote, quoteKey } from "@/lib/quote-list";

export type GItem = {
  pid: string; option: string; brand: string; qty: number;
  name: string; unit: string; gst: number; kid: string; pic?: { src: string; logo?: boolean } | null; icon?: string;
};
const K = "kp-cart";
let mem: GItem[] = [];
export const gKey = (i: Pick<GItem, "pid" | "option" | "brand">) => `${i.pid}|${i.option}|${i.brand}`;

export function loadGuestCart(): GItem[] {
  try {
    const v = JSON.parse(localStorage.getItem(K) || "[]");
    if (Array.isArray(v)) mem = v.filter((x) => x && typeof x.pid === "string" && Number(x.qty) > 0);
  } catch { /* storage blocked: keep what is in memory */ }
  return mem;
}
export function saveGuestCart(list: GItem[]) {
  mem = list;
  try { if (list.length) localStorage.setItem(K, JSON.stringify(list)); else localStorage.removeItem(K); } catch { /* memory only */ }
  window.dispatchEvent(new CustomEvent("kp-cart"));
}
export function addGuest(item: GItem) {
  const l = loadGuestCart().slice(), i = l.findIndex((x) => gKey(x) === gKey(item));
  if (i > -1) l[i] = { ...l[i], ...item, qty: Math.round((l[i].qty + item.qty) * 1000) / 1000 }; else l.push(item);
  saveGuestCart(l);
}
export const guestCount = () => loadGuestCart().length;

let merging: Promise<number> | null = null;
/** Moves the browser cart into the logged-in buyer's cart. Items the server will not take (no price any more,
 *  product withdrawn) go to the quote list instead, so nothing is lost. Runs once at a time; returns items moved. */
export function mergeGuestCart(): Promise<number> {
  if (merging) return merging;
  merging = (async () => {
    const items = loadGuestCart();
    if (!items.length) return 0;
    let moved = 0;
    const left: GItem[] = [], toQuote: GItem[] = [];
    for (const it of items) {
      try {
        const r = await fetch("/api/cart", { method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ product_id: it.pid, option: it.option, brand: it.brand, qty: it.qty, mode: "add" }) });
        if (r.ok) moved++;
        else if (r.status === 401 || r.status === 403 || r.status >= 500) left.push(it);   // not a buyer yet, or try later
        else toQuote.push(it);
      } catch { left.push(it); }
    }
    if (toQuote.length) {
      const q = loadQuote().slice();
      for (const it of toQuote) {
        const qi = { n: it.brand ? `${it.name} (${it.brand})` : it.name, c: "", u: it.unit, q: String(it.qty), id: it.pid, o: `${it.option ? it.option + " · " : ""}${it.kid}` };
        if (!q.some((x) => quoteKey(x) === quoteKey(qi))) q.push(qi);
      }
      saveQuote(q);
    }
    saveGuestCart(left);
    return moved;
  })().finally(() => { merging = null; });
  return merging;
}
