"use server";
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/server";
import { STATES, validateGSTIN } from "@/lib/gst";
import type { FormState } from "@/components/form";

const str = (f: FormData, k: string, n = 500) => String(f.get(k) || "").trim().slice(0, n);
const GST_RATES = [0, 0.25, 3, 5, 12, 18, 28, 40];
const ORDER_STATUSES = ["pending_payment", "placed", "confirmed", "sourcing", "dispatched", "delivered", "cancelled"];

// ---------------------------------------------------------------- products
export async function saveProduct(_: FormState, f: FormData): Promise<FormState> {
  await requireStaff();
  const db = adminClient();
  const isNew = f.get("is_new") === "1";
  const id = str(f, "id", 61).toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{1,60}$/.test(id)) return { error: "Product code: lower-case letters, digits and hyphens only (e.g. led-high-bay)." };
  const sub = str(f, "subcategory_id", 80);
  const { data: s } = await db.from("subcategories").select("id,category_id").eq("id", sub).maybeSingle();
  if (!s) return { error: "Choose a sub-category." };
  const specs = str(f, "specs", 5000).split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const i = l.indexOf(":"); return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : [l, ""];
  });
  const options = Array.from(new Set(str(f, "options", 3000).split("\n").map((l) => l.trim()).filter(Boolean)));
  const hsn = str(f, "hsn", 8), gst = Number(str(f, "gst_rate", 6));
  if (hsn && !/^([0-9]{4}|[0-9]{6}|[0-9]{8})$/.test(hsn)) return { error: "HSN / SAC must be 4, 6 or 8 digits." };
  if (!GST_RATES.includes(gst)) return { error: "Choose a GST rate." };
  const row: Record<string, unknown> = {
    id, category_id: s.category_id, subcategory_id: s.id, name: str(f, "name", 200), short: str(f, "short", 400), specs, options,
    unit: str(f, "unit", 20) || "nos", hsn, gst_rate: gst, sort: Number(str(f, "sort", 6)) || 0,
    popular: f.get("popular") === "on", active: f.get("active") === "on",
  };
  if (!row.name) return { error: "Name is required." };
  const iconFrom = str(f, "icon_from", 61);
  if (iconFrom) {
    const { data: src } = await db.from("products").select("icon_svg").eq("id", iconFrom).maybeSingle();
    if (src) row.icon_svg = src.icon_svg;
  }
  if (isNew) {
    const { data: ex } = await db.from("products").select("id").eq("id", id).maybeSingle();
    if (ex) return { error: "That product code is already used." };
    const { error } = await db.from("products").insert(row);
    if (error) return { error: error.message };
  } else {
    const { error } = await db.from("products").update(row).eq("id", str(f, "orig_id", 61));
    if (error) return { error: error.message };
  }
  revalidateTag("catalog"); revalidatePath("/", "layout");
  if (isNew) redirect(`/admin/products/${id}?saved=1`);
  return { ok: "Saved. The shop shows the change within a minute." };
}

// ---------------------------------------------------------------- companies & prices
export async function updateCompanyAdmin(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireStaff();
  const db = adminClient();
  const id = str(f, "id", 40);
  const status = str(f, "status", 20);
  if (!["pending", "approved", "suspended"].includes(status)) return { error: "Bad status." };
  const gIn = str(f, "gstin", 15);
  let gstin: string | null = null, state = str(f, "state_code", 2);
  if (gIn) { const v = validateGSTIN(gIn); if (!v.ok) return { error: v.error }; gstin = v.gstin; state = v.stateCode; }
  if (!STATES[state]) return { error: "Choose the state." };
  const { error } = await db.from("companies").update({
    name: str(f, "name", 200), gstin, state_code: state, billing_address: str(f, "billing_address", 500), city: str(f, "city", 100), pincode: str(f, "pincode", 6),
    status, credit_allowed: f.get("credit_allowed") === "on", credit_days: Math.max(0, Math.min(180, Number(str(f, "credit_days", 3)) || 0)),
    admin_note: str(f, "admin_note", 2000) || null,
  }).eq("id", id);
  if (error) return { error: error.message.includes("gstin") ? "Another company already uses this GSTIN." : error.message };
  console.log(`company ${id} set to ${status} by ${me.email}`);
  revalidatePath(`/admin/companies/${id}`);
  return { ok: "Saved." };
}

/** Saves the whole price list of one company. Inputs are named  p|<product>|<option>  ('' option = any size). Empty = no price. */
export async function savePrices(_: FormState, f: FormData): Promise<FormState> {
  await requireStaff();
  const db = adminClient();
  const company = str(f, "company_id", 40);
  const valid = str(f, "valid_until", 10) || null;
  if (valid && !/^\d{4}-\d{2}-\d{2}$/.test(valid)) return { error: "Bad date." };
  const upserts: { company_id: string; product_id: string; option: string; price: number; valid_until: string | null }[] = [];
  const clear: { product_id: string; option: string }[] = [];
  for (const [k, v] of f.entries()) {
    if (!k.startsWith("p|")) continue;
    const [, product_id, ...rest] = k.split("|"); const option = rest.join("|");
    const raw = String(v).replace(/[,₹\s]/g, "");
    if (!raw) { clear.push({ product_id, option }); continue; }
    const price = Number(raw);
    if (!(price > 0) || price > 1e9) return { error: `Price for ${product_id}${option ? " / " + option : ""} is not a valid amount.` };
    upserts.push({ company_id: company, product_id, option, price: Math.round(price * 100) / 100, valid_until: valid });
  }
  if (upserts.length) {
    const { error } = await db.from("customer_prices").upsert(upserts, { onConflict: "company_id,product_id,option" });
    if (error) return { error: error.message };
  }
  // delete only prices that existed and were emptied (one query), not every empty box on the form
  if (clear.length) {
    const { data: existing } = await db.from("customer_prices").select("id,product_id,option").eq("company_id", company);
    const emptied = new Set(clear.map((c) => `${c.product_id}|${c.option}`));
    const ids = (existing || []).filter((r) => emptied.has(`${r.product_id}|${r.option}`)).map((r) => r.id);
    if (ids.length) await db.from("customer_prices").delete().in("id", ids);
  }
  revalidatePath(`/admin/companies/${company}/prices`);
  return { ok: `Saved ${upserts.length} price(s).` };
}

export async function copyPrices(_: FormState, f: FormData): Promise<FormState> {
  await requireStaff();
  const db = adminClient();
  const to = str(f, "company_id", 40), from = str(f, "from_company", 40), pct = Number(str(f, "adjust_pct", 6) || 0);
  if (!from || from === to) return { error: "Choose another company to copy from." };
  if (!(pct > -90 && pct < 500)) return { error: "Adjustment should be a percentage, e.g. -5 or 3." };
  const { data } = await db.from("customer_prices").select("product_id,option,price,valid_until").eq("company_id", from);
  if (!data?.length) return { error: "That company has no prices." };
  const rows = data.map((r) => ({ company_id: to, product_id: r.product_id, option: r.option, price: Math.round(Number(r.price) * (1 + pct / 100) * 100) / 100, valid_until: r.valid_until }));
  const { error } = await db.from("customer_prices").upsert(rows, { onConflict: "company_id,product_id,option" });
  if (error) return { error: error.message };
  revalidatePath(`/admin/companies/${to}/prices`);
  return { ok: `Copied ${rows.length} price(s)${pct ? ` with ${pct > 0 ? "+" : ""}${pct}%` : ""}.` };
}

export async function setStaff(f: FormData) {
  const me = await requireStaff();
  const uid = str(f, "user_id", 40);
  if (uid === me.userId) return;
  await adminClient().from("profiles").update({ is_staff: f.get("on") === "1" }).eq("id", uid);
  revalidatePath("/admin/companies");
}

// ---------------------------------------------------------------- RFQs & quotes
export async function updateRfq(_: FormState, f: FormData): Promise<FormState> {
  await requireStaff();
  const id = str(f, "id", 40), status = str(f, "status", 20);
  if (!["new", "quoted", "accepted", "closed"].includes(status)) return { error: "Bad status." };
  const company = str(f, "company_id", 40) || null;
  await adminClient().from("rfqs").update({ status, admin_note: str(f, "admin_note", 4000) || null, ...(f.has("company_id") ? { company_id: company } : {}) }).eq("id", id);
  revalidatePath(`/admin/rfqs/${id}`);
  return { ok: "Saved." };
}

type QLine = { product_id?: string | null; description: string; option?: string; hsn?: string; unit?: string; qty: number; rate: number; gst_rate: number };

export async function saveQuote(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireStaff();
  const db = adminClient();
  let lines: QLine[] = [];
  try { lines = JSON.parse(str(f, "lines", 200000)); } catch { return { error: "Could not read the lines." }; }
  lines = lines.filter((l) => l.description?.trim());
  if (!lines.length) return { error: "Add at least one line." };
  for (const l of lines) {
    if (!(Number(l.qty) > 0)) return { error: `Quantity missing for “${l.description}”.` };
    if (!(Number(l.rate) >= 0)) return { error: `Rate missing for “${l.description}”.` };
    if (!GST_RATES.includes(Number(l.gst_rate))) return { error: `GST rate for “${l.description}” is not valid.` };
    if (l.hsn && !/^([0-9]{4}|[0-9]{6}|[0-9]{8})$/.test(l.hsn)) return { error: `HSN for “${l.description}” must be 4, 6 or 8 digits.` };
  }
  const rfq = str(f, "rfq_id", 40) || null, company = str(f, "company_id", 40) || null;
  const status = f.get("send") === "1" ? "sent" : "draft";
  const { data: q, error } = await db.from("quotes").insert({ rfq_id: rfq, company_id: company, status, valid_until: str(f, "valid_until", 10) || null, delivery: str(f, "delivery", 200) || null, notes: str(f, "notes", 4000) || null, created_by: me.userId }).select("id,number").single();
  if (error || !q) return { error: error?.message || "Could not save." };
  const { data: prods } = await db.from("products").select("id").in("id", lines.map((l) => l.product_id).filter(Boolean) as string[]);
  const known = new Set((prods || []).map((p) => p.id));
  const { error: e2 } = await db.from("quote_items").insert(lines.map((l, i) => ({
    quote_id: q.id, product_id: l.product_id && known.has(l.product_id) ? l.product_id : null, description: l.description.trim().slice(0, 300), option: (l.option || "").slice(0, 120),
    hsn: l.hsn || "", unit: (l.unit || "nos").slice(0, 20), qty: Number(l.qty), rate: Math.round(Number(l.rate) * 100) / 100, gst_rate: Number(l.gst_rate), sort: i,
  })));
  if (e2) { await db.from("quotes").delete().eq("id", q.id); return { error: e2.message }; }
  if (rfq && status === "sent") await db.from("rfqs").update({ status: "quoted", ...(company ? { company_id: company } : {}) }).eq("id", rfq);
  redirect(`/admin/quotes/${q.id}`);
}

export async function setQuoteStatus(f: FormData) {
  await requireStaff();
  const id = str(f, "id", 40), status = str(f, "status", 20);
  if (!["draft", "sent", "withdrawn"].includes(status)) return;
  const db = adminClient();
  const { data: q } = await db.from("quotes").update({ status }).eq("id", id).neq("status", "accepted").select("rfq_id").maybeSingle();
  if (q?.rfq_id && status === "sent") await db.from("rfqs").update({ status: "quoted" }).eq("id", q.rfq_id);
  revalidatePath(`/admin/quotes/${id}`);
}

// ---------------------------------------------------------------- orders & invoices
export async function updateOrderAdmin(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireStaff();
  const db = adminClient();
  const id = str(f, "id", 40), status = str(f, "status", 20), note = str(f, "note", 1000);
  if (!ORDER_STATUSES.includes(status)) return { error: "Bad status." };
  const { data: o } = await db.from("orders").select("status,payment_status").eq("id", id).maybeSingle();
  if (!o) return { error: "Order not found." };
  const patch: Record<string, unknown> = { status, tracking_note: str(f, "tracking_note", 2000) || null };
  const pay = str(f, "payment_status", 20);
  if (["unpaid", "paid", "failed", "refunded"].includes(pay)) patch.payment_status = pay;
  await db.from("orders").update(patch).eq("id", id);
  if (status !== o.status || note || (pay && pay !== o.payment_status))
    await db.from("order_events").insert({ order_id: id, status, note: [pay && pay !== o.payment_status ? `Payment: ${pay}` : "", note].filter(Boolean).join(" · ") || null, by_user: me.userId });
  revalidatePath(`/admin/orders/${id}`);
  return { ok: "Saved." };
}

export async function issueInvoice(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireStaff();
  const db = adminClient();
  const id = str(f, "id", 40);
  const { data: o } = await db.from("orders").select("status,payment_status,payment_method").eq("id", id).maybeSingle();
  if (!o) return { error: "Order not found." };
  if (o.status === "cancelled" || o.status === "pending_payment") return { error: "Issue the invoice once the order is placed (and, for online orders, paid)." };
  const { data: items } = await db.from("order_items").select("name,hsn").eq("order_id", id);
  const noHsn = (items || []).filter((i) => !i.hsn).map((i) => i.name);
  if (noHsn.length) return { error: `Add the HSN / SAC code first for: ${noHsn.join(", ")}. (Edit it on the order lines below.)` };
  const { data, error } = await db.rpc("issue_invoice", { p_order: id, p_by: me.userId });
  if (error) return { error: error.message };
  revalidatePath(`/admin/orders/${id}`);
  return { ok: `Invoice ${(data as { number: string }).number} issued. The customer can download it from their account.` };
}

export async function setLineHsn(f: FormData) {
  await requireStaff();
  const db = adminClient();
  const line = str(f, "line_id", 40), hsn = str(f, "hsn", 8);
  if (!/^([0-9]{4}|[0-9]{6}|[0-9]{8})$/.test(hsn)) return;
  const { data: l } = await db.from("order_items").select("order_id").eq("id", line).maybeSingle();
  if (!l) return;
  const { data: inv } = await db.from("invoices").select("id").eq("order_id", l.order_id).maybeSingle();
  if (inv) return; // never change an issued invoice
  await db.from("order_items").update({ hsn }).eq("id", line);
  revalidatePath(`/admin/orders/${l.order_id}`);
}

export async function saveIrn(_: FormState, f: FormData): Promise<FormState> {
  await requireStaff();
  const id = str(f, "order_id", 40);
  await adminClient().from("invoices").update({ irn: str(f, "irn", 100) || null, ack_no: str(f, "ack_no", 40) || null }).eq("order_id", id);
  revalidatePath(`/admin/orders/${id}`);
  return { ok: "Saved." };
}
