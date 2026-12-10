"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireBuyer } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/server";
import { priceFor, pricesFor } from "@/lib/pricing";
import { createOrder, type DraftLine } from "@/lib/orders";
import { alertStaff } from "@/lib/notify";
import { siteUrl } from "@/lib/config";
import { inr } from "@/lib/money";
import type { Address } from "@/lib/types";
import type { FormState } from "@/components/form";

const str = (f: FormData, k: string, n = 300) => String(f.get(k) || "").trim().slice(0, n);

async function shipAddress(companyId: string, id: string): Promise<Address | null> {
  const { data } = await adminClient().from("company_addresses").select("*").eq("id", id).eq("company_id", companyId).maybeSingle();
  return data as Address | null;
}

function payMethod(f: FormData, creditAllowed: boolean): "online" | "bank_transfer" | "credit" | null {
  const m = str(f, "payment_method", 20);
  if (m === "online" || m === "bank_transfer") return m;
  if (m === "credit" && creditAllowed) return "credit";
  return null;
}

/** Turns the buyer's cart into an order (shared by the cart page and the old checkout address). */
async function orderFromCart(f: FormData): Promise<{ error: string } | { id: string; pm: "online" | "bank_transfer" | "credit" }> {
  const me = await requireBuyer("/cart");
  const db = adminClient();
  const ship = await shipAddress(me.company.id, str(f, "address_id", 40));
  if (!ship) return { error: "Please choose a delivery address." };
  const pm = payMethod(f, me.company.credit_allowed);
  if (!pm) return { error: "Please choose how you will pay." };
  if (pm === "online") {   // the payment gateway needs a mobile number; ask for it in the cart rather than fail later
    const phone = str(f, "phone", 20).replace(/\D/g, "").slice(-10);
    if ((me.profile.phone || "").replace(/\D/g, "").length < 10) {
      if (!/^[6-9]\d{9}$/.test(phone)) return { error: "Please enter your 10-digit mobile number for the online payment." };
      await db.from("profiles").update({ phone }).eq("id", me.userId);
    }
  }
  const { data: cart } = await db.from("cart_items").select("product_id,option,brand,qty,products(name,hsn,unit,gst_rate,active)").eq("user_id", me.userId).order("created_at");
  if (!cart?.length) return { error: "Your cart is empty." };
  const prices = await pricesFor(me.company, cart.map((c) => c.product_id));
  const lines: DraftLine[] = [];
  for (const c of cart) {
    const p = c.products as unknown as { name: string; hsn: string; unit: string; gst_rate: number; active: boolean } | null;
    const rate = priceFor(prices, c.product_id, c.option, c.brand);
    if (!p || !p.active || rate === null) return { error: `“${p?.name || c.product_id}” no longer has a price. Please remove it from the cart and add it to your quote list.` };
    lines.push({ product_id: c.product_id, name: p.name, option: c.option, brand: c.brand, hsn: p.hsn, unit: p.unit, qty: Number(c.qty), rate, gst_rate: Number(p.gst_rate) });
  }
  let order;
  try { order = await createOrder({ company: me.company, userId: me.userId, ship, lines, paymentMethod: pm, poNumber: str(f, "po_number", 80), notes: str(f, "notes", 2000) }); }
  catch (e) { return { error: (e as Error).message }; }
  await db.from("cart_items").delete().eq("user_id", me.userId);
  await alertStaff(`New order ${order.number} from ${me.company.name} (${inr(order.total)})`, `Payment: ${pm}\nOpen: ${siteUrl()}/admin/orders/${order.id}`);
  revalidatePath("/account");
  return { id: order.id, pm };
}

/** The cart page: places the order and tells the page whether to open the payment window. */
export async function placeOrder(f: FormData): Promise<{ error: string } | { orderId: string; pay: boolean }> {
  const r = await orderFromCart(f);
  return "error" in r ? r : { orderId: r.id, pay: r.pm === "online" };
}

/** Form version (no script needed): places the order, then goes to payment or to the order. */
export async function checkout(_: FormState, f: FormData): Promise<FormState> {
  const r = await orderFromCart(f);
  if ("error" in r) return r;
  redirect(r.pm === "online" ? `/pay/${r.id}` : `/account/orders/${r.id}?placed=1`);
}

/** Puts the items of an earlier order back in the cart at today's account prices. */
export async function reorder(f: FormData) {
  const me = await requireBuyer("/account/orders");
  const db = adminClient();
  const { data: order } = await db.from("orders").select("id").eq("id", str(f, "order_id", 40)).eq("company_id", me.company.id).maybeSingle();
  if (!order) redirect("/account/orders");
  const { data: items } = await db.from("order_items").select("product_id,option,brand,qty,products(active)").eq("order_id", order.id);
  const ids = (items || []).map((i) => i.product_id).filter(Boolean) as string[];
  const prices = await pricesFor(me.company, ids);
  const { data: cart } = await db.from("cart_items").select("product_id,option,brand,qty").eq("user_id", me.userId);
  const merged = new Map((cart || []).map((c) => [`${c.product_id}|${c.option}|${c.brand}`, { user_id: me.userId, product_id: c.product_id, option: c.option, brand: c.brand, qty: Number(c.qty) }]));
  let added = 0, skipped = 0;
  for (const it of items || []) {
    const active = (it.products as unknown as { active: boolean } | null)?.active;
    if (!it.product_id || !active || priceFor(prices, it.product_id, it.option, it.brand) === null) { skipped++; continue; }
    const k = `${it.product_id}|${it.option}|${it.brand}`, ex = merged.get(k);
    merged.set(k, { user_id: me.userId, product_id: it.product_id, option: it.option, brand: it.brand, qty: Number(it.qty) + (ex ? ex.qty : 0) });
    added++;
  }
  if (added) await db.from("cart_items").upsert([...merged.values()], { onConflict: "user_id,product_id,option,brand" });
  redirect(`/cart?reordered=${added}&skipped=${skipped}`);
}

export async function cancelOrder(f: FormData) {
  const me = await requireBuyer("/account/orders");
  const id = str(f, "order_id", 40);
  const db = adminClient();
  const { data } = await db.from("orders").update({ status: "cancelled" }).eq("id", id).eq("company_id", me.company.id).eq("status", "pending_payment").eq("payment_status", "unpaid").select("id");
  if (data?.length) await db.from("order_events").insert({ order_id: id, status: "cancelled", note: "Cancelled by customer before payment", by_user: me.userId });
  revalidatePath(`/account/orders/${id}`);
}

/** Accept a quote: order the quoted lines at the quoted rates. */
export async function acceptQuote(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireBuyer("/account/quotes");
  const db = adminClient();
  const { data: q } = await db.from("quotes").select("*").eq("id", str(f, "quote_id", 40)).eq("company_id", me.company.id).maybeSingle();
  if (!q || q.status !== "sent") return { error: "This quote is no longer open." };
  if (q.valid_until && q.valid_until < new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10)) return { error: "This quote has expired. Please ask us to revalidate it." };
  const ship = await shipAddress(me.company.id, str(f, "address_id", 40));
  if (!ship) return { error: "Please choose a delivery address." };
  const pm = payMethod(f, me.company.credit_allowed);
  if (!pm) return { error: "Please choose how you will pay." };
  const { data: items } = await db.from("quote_items").select("*").eq("quote_id", q.id).order("sort");
  if (!items?.length) return { error: "This quote has no lines." };
  let order;
  try {
    order = await createOrder({ company: me.company, userId: me.userId, ship, paymentMethod: pm, poNumber: str(f, "po_number", 80), notes: str(f, "notes", 2000), quoteId: q.id,
      lines: items.map((i) => ({ product_id: i.product_id, name: i.description, option: i.option, brand: i.brand || "", hsn: i.hsn, unit: i.unit, qty: Number(i.qty), rate: Number(i.rate), gst_rate: Number(i.gst_rate) })) });
  } catch (e) { return { error: (e as Error).message }; }
  await db.from("quotes").update({ status: "accepted" }).eq("id", q.id);
  if (q.rfq_id) await db.from("rfqs").update({ status: "accepted" }).eq("id", q.rfq_id);
  await alertStaff(`Quote ${q.number} accepted: order ${order.number} from ${me.company.name} (${inr(order.total)})`, `Payment: ${pm}\nOpen: ${siteUrl()}/admin/orders/${order.id}`);
  redirect(pm === "online" ? `/pay/${order.id}` : `/account/orders/${order.id}?placed=1`);
}
