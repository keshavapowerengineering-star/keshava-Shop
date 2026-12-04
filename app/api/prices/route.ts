import { NextResponse } from "next/server";
import { getMe } from "@/lib/auth";
import { pricesFor } from "@/lib/pricing";

export const dynamic = "force-dynamic";

/** Prices for the given products: public list prices for everyone, plus this company's account prices once approved. */
export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get("ids") || "").split(",").filter((x) => /^[a-z0-9-]{2,61}$/.test(x)).slice(0, 200);
  const h = { "cache-control": "private, no-store" };
  const me = await getMe().catch(() => null);
  const state = !me ? "anon" : !me.company ? "nocompany" : me.company.status === "approved" ? "approved" : me.company.status === "suspended" ? "suspended" : "pending";
  const { list, mine } = ids.length ? await pricesFor(me?.company ?? null, ids) : { list: {}, mine: {} };
  return NextResponse.json({ state, list, mine }, { headers: h });
}
