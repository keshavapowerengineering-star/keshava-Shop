import { NextResponse } from "next/server";
import { getMe } from "@/lib/auth";
import { cardPrices, pricesFor } from "@/lib/pricing";

export const dynamic = "force-dynamic";

const idList = (v: string | null, max: number) => (v || "").split(",").filter((x) => /^[a-z0-9-]{2,61}$/.test(x)).slice(0, max);

/** Prices for products on a page: public list prices for everyone, plus this company's account prices once approved.
 *  ?ids=a,b   every price row of these products (the product page's own product)
 *  ?lo=c,d    only the lowest price of each product (cards on listing, search and related-product rows) */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const ids = idList(sp.get("ids"), 20), lo = idList(sp.get("lo"), 300);
  const h = { "cache-control": "private, no-store" };
  const me = await getMe().catch(() => null);
  const state = !me ? "anon" : !me.company ? "nocompany" : me.company.status === "approved" ? "approved" : me.company.status === "suspended" ? "suspended" : "pending";
  const company = me?.company ?? null;
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ state, list: {}, mine: {}, lo: {} }, { headers: h });   // no database set up
  try {
    const [full, cards] = await Promise.all([
      ids.length ? pricesFor(company, ids) : Promise.resolve({ list: {}, mine: {} }),
      lo.length ? cardPrices(company, lo) : Promise.resolve({}),
    ]);
    return NextResponse.json({ state, list: full.list, mine: full.mine, lo: cards }, { headers: h });
  } catch (e) {
    console.error("Prices could not be read:", (e as Error).message);
    return NextResponse.json({ state, list: {}, mine: {}, lo: {} }, { headers: h });
  }
}
