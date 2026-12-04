import { NextResponse } from "next/server";
import { canBuy, getMe, sameOrigin } from "@/lib/auth";
import { priceFor, pricesFor } from "@/lib/pricing";
import { adminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Add to / change / remove from the signed-in buyer's cart. Body: {product_id, option, brand, qty, mode: "add"|"set"|"remove"} */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Bad origin" }, { status: 403 });
  const me = await getMe();
  if (!me) return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  if (!me.company) return NextResponse.json({ error: "Please add your company details first (Account → Company & team), so we can make out the GST invoice." }, { status: 403 });
  if (!canBuy(me.company)) return NextResponse.json({ error: "Online ordering is on hold for your company. Please call us." }, { status: 403 });
  const b = await req.json().catch(() => null) as { product_id?: string; option?: string; brand?: string; qty?: number; mode?: string } | null;
  const pid = String(b?.product_id || ""), option = String(b?.option || "").slice(0, 120), brand = String(b?.brand || "").slice(0, 80), mode = b?.mode || "add";
  const qty = Number(b?.qty);
  if (!/^[a-z0-9-]{2,61}$/.test(pid)) return NextResponse.json({ error: "Unknown product." }, { status: 400 });
  const db = adminClient();
  if (mode === "remove") {
    await db.from("cart_items").delete().eq("user_id", me.userId).eq("product_id", pid).eq("option", option).eq("brand", brand);
    return NextResponse.json({ ok: true });
  }
  if (!Number.isFinite(qty) || qty <= 0 || qty > 1e6) return NextResponse.json({ error: "Please enter a quantity." }, { status: 400 });
  const { data: prod } = await db.from("products").select("id,options,brands,active").eq("id", pid).maybeSingle();
  if (!prod || !prod.active) return NextResponse.json({ error: "This product is not available." }, { status: 404 });
  if (option && !(prod.options as string[]).includes(option)) return NextResponse.json({ error: "Unknown rating / size." }, { status: 400 });
  if (brand && !(prod.brands as string[]).includes(brand)) return NextResponse.json({ error: "Unknown brand." }, { status: 400 });
  const price = priceFor(await pricesFor(me.company, [pid]), pid, option, brand);
  if (price === null) return NextResponse.json({ error: "There is no price for this item yet. Please add it to your quote list." }, { status: 409 });
  let newQty = Math.round(qty * 1000) / 1000;
  if (mode === "add") {
    const { data: ex } = await db.from("cart_items").select("qty").eq("user_id", me.userId).eq("product_id", pid).eq("option", option).eq("brand", brand).maybeSingle();
    if (ex) newQty += Number(ex.qty);
  }
  const { error } = await db.from("cart_items").upsert({ user_id: me.userId, product_id: pid, option, brand, qty: newQty }, { onConflict: "user_id,product_id,option,brand" });
  if (error) return NextResponse.json({ error: "Could not update the cart." }, { status: 500 });
  return NextResponse.json({ ok: true, qty: newQty });
}
