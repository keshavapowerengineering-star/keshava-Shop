import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/server";
import { cfGetOrder, cfVerifyWebhook } from "@/lib/cashfree";
import { markPaid } from "@/lib/orders";

export const dynamic = "force-dynamic";

/** Cashfree server-to-server notification. Signature checked, then the order is re-read from Cashfree. */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!cfVerifyWebhook(raw, req.headers.get("x-webhook-timestamp"), req.headers.get("x-webhook-signature")))
    return NextResponse.json({ error: "bad signature" }, { status: 401 });
  let gatewayOrderId = "";
  try { gatewayOrderId = String(JSON.parse(raw)?.data?.order?.order_id || ""); } catch { /* ignore */ }
  if (!gatewayOrderId) return NextResponse.json({ ok: true });
  const db = adminClient();
  const { data: pay } = await db.from("payments").select("order_id,amount").eq("gateway_order_id", gatewayOrderId).maybeSingle();
  if (!pay) return NextResponse.json({ ok: true });
  try {
    const o = await cfGetOrder(gatewayOrderId);
    if (o.order_status === "PAID" && Number(o.order_amount) === Number(pay.amount)) await markPaid(pay.order_id, gatewayOrderId, o);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "retry" }, { status: 500 }); // Cashfree retries
  }
  return NextResponse.json({ ok: true });
}
