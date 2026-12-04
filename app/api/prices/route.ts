import { NextResponse } from "next/server";
import { getMe } from "@/lib/auth";
import { companyPrices } from "@/lib/pricing";

export const dynamic = "force-dynamic";

/** This customer's prices for the given products. Visitors and unapproved companies get none. */
export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get("ids") || "").split(",").filter((x) => /^[a-z0-9-]{2,61}$/.test(x)).slice(0, 200);
  const h = { "cache-control": "private, no-store" };
  const me = await getMe().catch(() => null);
  if (!me) return NextResponse.json({ state: "anon" }, { headers: h });
  if (!me.company) return NextResponse.json({ state: "nocompany" }, { headers: h });
  if (me.company.status !== "approved") return NextResponse.json({ state: "pending" }, { headers: h });
  const rows = ids.length ? await companyPrices(me.company.id, ids) : [];
  const prices: Record<string, Record<string, number>> = {};
  for (const r of rows) (prices[r.product_id] ||= {})[r.option] = r.price;
  return NextResponse.json({ state: "approved", prices }, { headers: h });
}
