"use server";
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/server";
import { inSlices, selectAll } from "@/lib/supabase/all";
import { IMAGE_BUCKET, IMAGE_MAX, IMAGE_TYPES } from "@/lib/images";
import { STATES, validateGSTIN } from "@/lib/gst";
import type { FormState } from "@/components/form";
import { splitRow } from "@/lib/csv";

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
  const options = Array.from(new Set(str(f, "options", 400000).split("\n").map((l) => l.trim()).filter(Boolean)));
  const brands = Array.from(new Set(str(f, "brands", 2000).split("\n").map((l) => l.trim()).filter(Boolean)));
  if ([...options, ...brands].some((x) => x.includes("|"))) return { error: "Sizes and brands cannot contain “|”." };
  const hsn = str(f, "hsn", 8), gst = Number(str(f, "gst_rate", 6));
  if (hsn && !/^([0-9]{4}|[0-9]{6}|[0-9]{8})$/.test(hsn)) return { error: "HSN / SAC must be 4, 6 or 8 digits." };
  if (!GST_RATES.includes(gst)) return { error: "Choose a GST rate." };
  const row: Record<string, unknown> = {
    id, category_id: s.category_id, subcategory_id: s.id, name: str(f, "name", 200), short: str(f, "short", 400), specs, options, brands,
    unit: str(f, "unit", 20) || "nos", hsn, gst_rate: gst, sort: Number(str(f, "sort", 6)) || 0,
    popular: f.get("popular") === "on", active: f.get("active") === "on",
  };
  if (!row.name) return { error: "Name is required." };
  // photo: upload a new one, or remove the current one
  row.image_credit = str(f, "image_credit", 120);
  const photo = f.get("photo");
  if (photo instanceof File && photo.size > 0) {
    const ext = IMAGE_TYPES[photo.type];
    if (!ext) return { error: "The photo must be a JPG, PNG or WebP file." };
    if (photo.size > IMAGE_MAX) return { error: "The photo is larger than 2 MB. Please make it smaller and try again." };
    if (f.get("photo_rights") !== "on") return { error: "Please tick that you took the photo or the brand allows you to use it." };
    const path = `${id}/${Date.now()}.${ext}`;
    const { error: up } = await db.storage.from(IMAGE_BUCKET).upload(path, photo, { contentType: photo.type, cacheControl: "31536000", upsert: false });
    if (up) return { error: "Could not upload the photo: " + up.message };
    row.image_path = path;
  } else if (f.get("photo_remove") === "on") {
    row.image_path = "";
  }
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
    const orig = str(f, "orig_id", 61);
    const { data: before } = "image_path" in row ? await db.from("products").select("image_path").eq("id", orig).maybeSingle() : { data: null };
    const { error } = await db.from("products").update(row).eq("id", orig);
    if (error) return { error: error.message };
    if (before?.image_path && before.image_path !== row.image_path) await db.storage.from(IMAGE_BUCKET).remove([before.image_path]);   // old photo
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

type Cell = { product_id: string; option: string; brand: string; price: number | null; mrp: number | null };
/** Reads the price grid (inputs  p|product|size|brand  and optional  m|…  for MRP). */
function readGrid(f: FormData): { cells: Cell[] } | { error: string } {
  const cells = new Map<string, Cell>();
  for (const [k, v] of f.entries()) {
    if (!k.startsWith("p|") && !k.startsWith("m|")) continue;
    const parts = k.split("|"); if (parts.length !== 4) continue;
    const [kind, product_id, option, brand] = parts, key = `${product_id}|${option}|${brand}`;
    const c = cells.get(key) || { product_id, option, brand, price: null, mrp: null };
    const raw = String(v).replace(/[,₹\s]/g, "");
    if (raw) {
      const n = Number(raw);
      if (!(n > 0) || n > 1e9) return { error: `“${raw}” for ${product_id}${option ? " / " + option : ""}${brand ? " / " + brand : ""} is not a valid amount.` };
      if (kind === "p") c.price = Math.round(n * 100) / 100; else c.mrp = Math.round(n * 100) / 100;
    }
    cells.set(key, c);
  }
  for (const c of cells.values()) if (c.mrp !== null && c.price !== null && c.mrp < c.price) return { error: `MRP is below the price for ${c.product_id}${c.option ? " / " + c.option : ""}.` };
  return { cells: [...cells.values()] };
}

/** Saves a whole price grid: the public list prices (company_id = null) or one company's account prices. */
async function saveGrid(f: FormData, company: string | null): Promise<FormState> {
  const db = adminClient();
  const g = readGrid(f); if ("error" in g) return g;
  const valid = str(f, "valid_until", 10) || null;
  if (valid && !/^\d{4}-\d{2}-\d{2}$/.test(valid)) return { error: "Bad date." };
  const table = company ? "customer_prices" : "list_prices";
  const keep = g.cells.filter((c) => c.price !== null);
  try {
    if (keep.length) {
      const rows = keep.map((c) => company
        ? { company_id: company, product_id: c.product_id, option: c.option, brand: c.brand, price: c.price!, valid_until: valid }
        : { product_id: c.product_id, option: c.option, brand: c.brand, price: c.price!, mrp: c.mrp });
      await inSlices(rows, 1000, (part) => db.from(table).upsert(part, { onConflict: company ? "company_id,product_id,option,brand" : "product_id,option,brand" }));
    }
    // delete only rows that existed and were emptied (looked up for the products on this grid only)
    const emptiedCells = g.cells.filter((c) => c.price === null);
    const emptied = new Set(emptiedCells.map((c) => `${c.product_id}|${c.option}|${c.brand}`));
    if (emptied.size) {
      const pids = Array.from(new Set(emptiedCells.map((c) => c.product_id)));
      const existing = await selectAll<{ id: string; product_id: string; option: string; brand: string }>((a, b) => {
        let q = db.from(table).select("id,product_id,option,brand").in("product_id", pids);
        if (company) q = q.eq("company_id", company);
        return q.order("id").range(a, b);
      });
      const ids = existing.filter((r) => emptied.has(`${r.product_id}|${r.option}|${r.brand}`)).map((r) => r.id);
      await inSlices(ids, 200, (part) => db.from(table).delete().in("id", part));
    }
  } catch (e) { return { error: (e as Error).message }; }
  revalidateTag("prices");
  return { ok: `Saved ${keep.length} price(s).` };
}

export async function savePrices(_: FormState, f: FormData): Promise<FormState> {
  await requireStaff();
  const company = str(f, "company_id", 40);
  const r = await saveGrid(f, company);
  revalidatePath(`/admin/companies/${company}/prices`);
  return r;
}

export async function saveListPrices(_: FormState, f: FormData): Promise<FormState> {
  await requireStaff();
  const r = await saveGrid(f, null);
  revalidatePath("/admin/prices");
  return r;
}

/** Paste from Excel (tab-separated) or upload a CSV:  code, size, brand, price, mrp.  Unknown sizes and brands are added to the product. */
export async function importPrices(_: FormState, f: FormData): Promise<FormState> {
  await requireStaff();
  const db = adminClient();
  const company = str(f, "company_id", 40) || null;
  let text = String(f.get("paste") || "");
  const file = f.get("file");
  if (file instanceof File && file.size > 0) { if (file.size > 2_000_000) return { error: "File too large (max 2 MB)." }; text += "\n" + await file.text(); }
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { error: "Paste rows or choose a CSV file." };
  const split = splitRow;
  const { data: prods } = await db.from("products").select("id,options,brands");
  const byId = new Map((prods || []).map((p) => [p.id, { options: [...(p.options as string[])], brands: [...(p.brands as string[])], changed: false }]));
  const rows: Record<string, unknown>[] = [], errors: string[] = [];
  lines.forEach((l, i) => {
    const [code = "", size = "", brand = "", price = "", mrp = ""] = split(l);
    if (i === 0 && /code|product/i.test(code) && !/\d/.test(price)) return; // header row
    const id = code.toLowerCase().replace(/^kis-/, "");
    const p = byId.get(id);
    const n = Number(price.replace(/[,₹\s]/g, "")), m = mrp ? Number(mrp.replace(/[,₹\s]/g, "")) : null;
    if (!price.trim()) return; // row left blank in the template: skip
    if (!p) { errors.push(`line ${i + 1}: unknown product code “${code}”`); return; }
    if (!(n > 0)) { errors.push(`line ${i + 1}: price “${price}” is not a number`); return; }
    if (m !== null && !(m >= n)) { errors.push(`line ${i + 1}: MRP must be at least the price`); return; }
    if (brand.includes("|") || size.includes("|")) { errors.push(`line ${i + 1}: “|” is not allowed`); return; }
    if (size && !p.options.includes(size)) { p.options.push(size); p.changed = true; }
    if (brand && !p.brands.includes(brand)) { p.brands.push(brand); p.changed = true; }
    rows.push(company ? { company_id: company, product_id: id, option: size, brand, price: Math.round(n * 100) / 100 }
                      : { product_id: id, option: size, brand, price: Math.round(n * 100) / 100, mrp: m });
  });
  if (errors.length) return { error: `Nothing saved. Please fix: ${errors.slice(0, 8).join("; ")}${errors.length > 8 ? ` (and ${errors.length - 8} more)` : ""}.` };
  if (!rows.length) return { error: "No price rows found." };
  for (const [id, p] of byId) if (p.changed) await db.from("products").update({ options: p.options, brands: p.brands }).eq("id", id);
  try { await inSlices(rows, 1000, (part) => db.from(company ? "customer_prices" : "list_prices").upsert(part, { onConflict: company ? "company_id,product_id,option,brand" : "product_id,option,brand" })); }
  catch (e) { return { error: (e as Error).message }; }
  revalidateTag("catalog"); revalidateTag("prices"); revalidatePath(company ? `/admin/companies/${company}/prices` : "/admin/prices");
  const added = [...byId.values()].filter((p) => p.changed).length;
  return { ok: `Imported ${rows.length} price(s).${added ? ` New sizes or brands were added to ${added} product(s).` : ""}` };
}

export async function copyPrices(_: FormState, f: FormData): Promise<FormState> {
  await requireStaff();
  const db = adminClient();
  const to = str(f, "company_id", 40), from = str(f, "from_company", 40), pct = Number(str(f, "adjust_pct", 6) || 0);
  if (!from || from === to) return { error: "Choose where to copy from." };
  if (!(pct > -90 && pct < 500)) return { error: "Adjustment should be a percentage, e.g. -5 or 3." };
  type R = { product_id: string; option: string; brand: string; price: number; valid_until?: string | null };
  let data: R[];
  try {
    data = await selectAll<R>((a, b) => from === "list"
      ? db.from("list_prices").select("product_id,option,brand,price").order("id").range(a, b)
      : db.from("customer_prices").select("product_id,option,brand,price,valid_until").eq("company_id", from).order("id").range(a, b));
  } catch (e) { return { error: (e as Error).message }; }
  if (!data.length) return { error: "There are no prices to copy." };
  const rows = data.map((r) => ({ company_id: to, product_id: r.product_id, option: r.option, brand: r.brand, price: Math.round(Number(r.price) * (1 + pct / 100) * 100) / 100, valid_until: r.valid_until ?? null }));
  try { await inSlices(rows, 1000, (part) => db.from("customer_prices").upsert(part, { onConflict: "company_id,product_id,option,brand" })); }
  catch (e) { return { error: (e as Error).message }; }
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

type QLine = { product_id?: string | null; description: string; option?: string; brand?: string; hsn?: string; unit?: string; qty: number; rate: number; gst_rate: number };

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
    quote_id: q.id, product_id: l.product_id && known.has(l.product_id) ? l.product_id : null, description: l.description.trim().slice(0, 300), option: (l.option || "").slice(0, 120), brand: (l.brand || "").slice(0, 80),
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

/** Set a discount off the list price for a brand, on all products or one category / sub-category / product.
 *  The list price is kept as the struck-through price (mrp); the shop price becomes list x (1 - %). 0% removes the discount. */
export async function applyDiscount(_: FormState, f: FormData): Promise<FormState> {
  await requireStaff();
  const db = adminClient();
  const brand = str(f, "brand", 80), scope = str(f, "scope", 100), pct = Number(str(f, "pct", 6));
  if (!(pct >= 0 && pct < 95)) return { error: "Discount must be between 0 and 95%." };
  let ids: string[] | null = null;
  if (scope && scope !== "all") {
    const [kind, id] = scope.split(":");
    const col = kind === "cat" ? "category_id" : kind === "sub" ? "subcategory_id" : "id";
    const { data } = await db.from("products").select("id").eq(col, id);
    ids = (data || []).map((p) => p.id);
    if (!ids.length) return { error: "No products in that selection." };
  }
  let rows: { product_id: string; option: string; brand: string; price: number; mrp: number | null }[];
  try {
    rows = await selectAll((a, b) => {
      let q = db.from("list_prices").select("id,product_id,option,brand,price,mrp").eq("brand", brand);
      if (ids) q = q.in("product_id", ids);
      return q.order("id").range(a, b);
    });
  } catch (e) { return { error: (e as Error).message }; }
  if (!rows.length) return { error: `No list prices for ${brand || "“any brand”"} in that selection.` };
  const upd = rows.map((r) => {
    const list = Number(r.mrp ?? r.price);
    return pct === 0
      ? { product_id: r.product_id, option: r.option, brand: r.brand, price: list, mrp: null }
      : { product_id: r.product_id, option: r.option, brand: r.brand, price: Math.round(list * (1 - pct / 100) * 100) / 100, mrp: list };
  });
  try { await inSlices(upd, 1000, (part) => db.from("list_prices").upsert(part, { onConflict: "product_id,option,brand" })); }
  catch (e) { return { error: (e as Error).message }; }
  revalidateTag("prices");
  revalidatePath("/admin/prices");
  return { ok: pct === 0 ? `Discount removed from ${upd.length} price(s); list price applies.` : `${pct}% off list now applies to ${upd.length} price(s). The list price shows struck through.` };
}
