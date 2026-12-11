"use server";
import { requireBuyer } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/server";
import { headers } from "next/headers";
import { cfConfigured, cfCreateOrder, cfEnv, cfOrderIdFor, cfReason } from "@/lib/cashfree";
import { siteUrl } from "@/lib/config";

/** Where Cashfree sends the buyer back: this shop's address, or localhost while testing on a computer. */
async function origin(): Promise<string> {
  const h = await headers();
  const host = (h.get("x-forwarded-host") || h.get("host") || "").toLowerCase();
  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return `http://${host}`;
  return siteUrl();
}

/** Opens (or re-uses) a Cashfree payment session for an unpaid online order of the buyer's company. */
export async function startPayment(orderId: string): Promise<{ sessionId: string; mode: "sandbox" | "production" } | { error: string }> {
  const me = await requireBuyer(`/pay/${orderId}`);
  if (!cfConfigured()) return { error: "Online payment is not switched on yet. Please choose bank transfer, or call us." };
  const db = adminClient();
  const { data: o } = await db.from("orders").select("id,number,total,status,payment_status,payment_method").eq("id", orderId).eq("company_id", me.company.id).maybeSingle();
  if (!o) return { error: "Order not found." };
  if (o.payment_status === "paid") return { error: "This order is already paid." };
  if (o.status === "cancelled") return { error: "This order was cancelled." };
  const env = cfEnv();
  // Re-use a session made in the last 20 minutes for the same amount
  const since = new Date(Date.now() - 20 * 60000).toISOString();
  const { data: prev } = await db.from("payments").select("payment_session_id,amount").eq("order_id", o.id).eq("env", env).eq("status", "created").gte("created_at", since).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (prev?.payment_session_id && Number(prev.amount) === Number(o.total)) return { sessionId: prev.payment_session_id, mode: env };
  const { count } = await db.from("payments").select("id", { count: "exact", head: true }).eq("order_id", o.id);
  const gatewayOrderId = cfOrderIdFor(o.number, (count || 0) + 1);
  const phone = (me.profile.phone || "").replace(/\D/g, "").slice(-10);
  if (phone.length !== 10) return { error: "Please add a 10-digit mobile number to your account first (needed by the payment gateway)." };
  const site = await origin();
  try {
    const cf = await cfCreateOrder({
      orderId: gatewayOrderId, amount: Number(o.total), customerId: me.company.id.replace(/-/g, ""), phone,
      name: me.profile.full_name || undefined, email: me.email || undefined,
      returnUrl: `${site}/pay/${o.id}/return?cf=${gatewayOrderId}`, notifyUrl: `${site}/api/cashfree/webhook`, note: `Keshava order ${o.number}`,
    }, crypto.randomUUID());
    if (!cf.payment_session_id) throw new Error("No payment session returned");
    await db.from("payments").insert({ order_id: o.id, env, gateway_order_id: gatewayOrderId, payment_session_id: cf.payment_session_id, amount: o.total, raw: cf });
    return { sessionId: cf.payment_session_id, mode: env };
  } catch (e) {
    console.error(e);
    return { error: cfReason(e) };
  }
}
