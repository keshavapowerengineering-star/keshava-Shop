import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/server";
import { cfGetOrder } from "@/lib/cashfree";
import { markPaid } from "@/lib/orders";

export const dynamic = "force-dynamic";

/** Cashfree sends the customer back here. Status is read from Cashfree's API, never from the URL. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  const cf = url.searchParams.get("cf") || "";
  const db = adminClient();
  const { data: pay } = await db.from("payments").select("order_id,gateway_order_id,amount").eq("gateway_order_id", cf).eq("order_id", id).maybeSingle();
  if (!pay) return NextResponse.redirect(new URL(`/account/orders/${id}`, url.origin));
  try {
    const o = await cfGetOrder(cf);
    if (o.order_status === "PAID" && Number(o.order_amount) === Number(pay.amount)) {
      await markPaid(id, cf, o);
      return NextResponse.redirect(new URL(`/account/orders/${id}?paid=1`, url.origin));
    }
    if (o.order_status === "EXPIRED" || o.order_status === "TERMINATED") await db.from("payments").update({ status: "expired", raw: o }).eq("gateway_order_id", cf);
  } catch (e) { console.error(e); }
  return NextResponse.redirect(new URL(`/pay/${id}?failed=1`, url.origin));
}
