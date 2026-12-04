// Cashfree Payments (PG API). Sandbox unless CASHFREE_ENV is exactly "production".
import { createHmac, timingSafeEqual } from "node:crypto";

export type CfEnv = "sandbox" | "production";
export const cfEnv = (): CfEnv => (process.env.CASHFREE_ENV === "production" ? "production" : "sandbox");
const base = () => (cfEnv() === "production" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg");
export const cfConfigured = () => !!(process.env.CASHFREE_CLIENT_ID && process.env.CASHFREE_CLIENT_SECRET);

function headers(): Record<string, string> {
  const id = process.env.CASHFREE_CLIENT_ID, secret = process.env.CASHFREE_CLIENT_SECRET;
  if (!id || !secret) throw new Error("Cashfree keys are not set (CASHFREE_CLIENT_ID / CASHFREE_CLIENT_SECRET).");
  // Guard: a production key used in sandbox mode (or the reverse) fails at Cashfree; also refuse obvious mix-ups here.
  if (cfEnv() === "sandbox" && /_PROD_|^prod/i.test(id)) throw new Error("CASHFREE_ENV is sandbox but the client ID looks like a production key.");
  return {
    "x-client-id": id,
    "x-client-secret": secret,
    "x-api-version": process.env.CASHFREE_API_VERSION || "2026-01-01",
    "content-type": "application/json",
    accept: "application/json",
  };
}

export type CfOrder = {
  cf_order_id?: string | number;
  order_id: string;
  order_amount: number;
  order_currency: string;
  order_status: "ACTIVE" | "PAID" | "EXPIRED" | "TERMINATED" | "TERMINATION_REQUESTED";
  payment_session_id?: string;
};

export async function cfCreateOrder(input: {
  orderId: string; amount: number; customerId: string; phone: string; name?: string; email?: string;
  returnUrl: string; notifyUrl: string; note?: string;
}, idempotencyKey?: string): Promise<CfOrder> {
  const body = {
    order_id: input.orderId,
    order_amount: Number(input.amount.toFixed(2)),
    order_currency: "INR",
    customer_details: {
      customer_id: input.customerId,
      customer_phone: input.phone,
      ...(input.name && input.name.length >= 3 ? { customer_name: input.name.slice(0, 100) } : {}),
      ...(input.email ? { customer_email: input.email.slice(0, 100) } : {}),
    },
    order_meta: { return_url: input.returnUrl, notify_url: input.notifyUrl },
    ...(input.note ? { order_note: input.note.slice(0, 200) } : {}),
  };
  const res = await fetch(`${base()}/orders`, {
    method: "POST",
    headers: { ...headers(), ...(idempotencyKey ? { "x-idempotency-key": idempotencyKey } : {}) },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Cashfree create order failed (${res.status}): ${json?.message || "unknown error"}`);
  return json as CfOrder;
}

export async function cfGetOrder(orderId: string): Promise<CfOrder> {
  const res = await fetch(`${base()}/orders/${encodeURIComponent(orderId)}`, { headers: headers(), cache: "no-store" });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Cashfree get order failed (${res.status}): ${json?.message || "unknown error"}`);
  return json as CfOrder;
}

/**
 * Webhook signature: base64(HMAC-SHA256(timestamp + rawBody, clientSecret)).
 * Cashfree's docs show the string both with and without a "." between the two parts, so both are accepted;
 * either way it needs the secret. The handler then re-reads the order from Cashfree before trusting it.
 */
export function cfVerifyWebhook(rawBody: string, timestamp: string | null, signature: string | null, secret = process.env.CASHFREE_CLIENT_SECRET || ""): boolean {
  if (!timestamp || !signature || !secret) return false;
  const want = Buffer.from(signature);
  for (const msg of [timestamp + rawBody, timestamp + "." + rawBody]) {
    const got = Buffer.from(createHmac("sha256", secret).update(msg).digest("base64"));
    if (got.length === want.length && timingSafeEqual(got, want)) return true;
  }
  return false;
}

/** Cashfree order IDs: letters, digits, _ and -, 3-45 chars. One per payment attempt. */
export const cfOrderIdFor = (orderNumber: string, attempt: number) => `${orderNumber}-${attempt}-${Date.now().toString(36)}`.slice(0, 45);
