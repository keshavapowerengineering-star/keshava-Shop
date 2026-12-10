#!/usr/bin/env node
// Checks all the data in the shop's database and prints a report. READ-ONLY: it never changes anything.
//
//   npm run check:db
//
// Uses the database in .env.local (NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY).
// Prints no keys, passwords, customer contact details or prices of individual customers.
import { createClient } from "@supabase/supabase-js";

const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const ok = (s) => console.log(`  ✓ ${s}`), bad = (s) => { console.log(`  ✗ ${s}`); problems++; }, warn = (s) => { console.log(`  ! ${s}`); warnings++; }, note = (s) => console.log(`      ${s}`);
const head = (t) => console.log(`\n${t}`);
let problems = 0, warnings = 0;
const todo = new Set();

const CATEGORIES = ["circuit-protection", "motor-control", "cables", "cable-management", "wiring-devices", "metering-power-quality", "lighting", "motors-pumps", "fire", "safety"];
const RETIRED = ["abb-other", "siemens-other"];
const EXPECT = { subs: 47, products: 195, prices: 17000 };

console.log("\nKeshava shop: database check (read-only)");
if (!url || !key) { console.log("\n  ✗ .env.local has no database address or secret key. Run: npm run setup\n"); process.exit(1); }
console.log(`Database: ${url.replace(/^https?:\/\//, "")}`);
const db = createClient(url, key, { auth: { persistSession: false } });

/** All rows of a table, 1000 at a time (the database's limit per request). */
async function all(table, cols) {
  const out = [];
  for (let a = 0; ; a += 1000) {
    const { data, error } = await db.from(table).select(cols).order(cols.split(",")[0]).range(a, a + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    out.push(...data);
    if (data.length < 1000) return out;
  }
}
const count = async (table, f = (q) => q) => { const r = await f(db.from(table).select("*", { count: "exact", head: true })); return r.error || r.count == null ? null : r.count; };
const list = (xs, n = 8) => xs.slice(0, n).join(", ") + (xs.length > n ? ` … and ${xs.length - n} more` : "");

// ---------------------------------------------------------------- 1. connection and tables
head("1. Connection and tables");
const first = await db.from("products").select("id", { count: "exact", head: true });
if (first.error) {
  bad(`Cannot read the database: ${first.error.message || "no answer"}`);
  if (/fetch failed|ENOTFOUND|ECONNREFUSED/i.test(first.error.message || "")) note("Check the address in .env.local and your internet connection.");
  else if (/Invalid API key|JWT|apikey/i.test(first.error.message || "")) note("The secret key in .env.local is wrong. Run: npm run setup");
  else note("The tables may not exist yet: run supabase/migrations/0001_init.sql in the Supabase SQL editor.");
  process.exit(1);
}
ok("Connected");
const TABLES = {
  "0001_init.sql": ["categories", "subcategories", "products", "companies", "profiles", "company_addresses", "company_invites", "customer_prices", "cart_items", "rfqs", "quotes", "quote_items", "orders", "order_items", "order_events", "payments", "invoices"],
  "0002_brands_list_prices.sql": ["list_prices"],
  "0005_rate_limits_and_errors.sql": ["rate_hits", "error_log"],
  "0007_offers.sql": ["offers"],
};
const missingTables = [];
for (const [file, ts] of Object.entries(TABLES)) for (const t of ts) if ((await count(t)) === null) { missingTables.push(t); todo.add(`Run supabase/migrations/${file} in the Supabase SQL editor`); }
for (const [file, col] of [["0002_brands_list_prices.sql", "brands"], ["0003_catalogue_numbers.sql", "option_info"], ["0004_product_images.sql", "image_path"]]) {
  const r = await db.from("products").select(col).limit(1);
  if (r.error) { bad(`Column products.${col} missing: migration ${file} not run`); todo.add(`Run supabase/migrations/${file} in the Supabase SQL editor`); }
}
if (missingTables.length) bad(`Missing tables: ${missingTables.join(", ")}`); else ok("All 21 tables exist");

// ---------------------------------------------------------------- 2. catalogue
head("2. Categories and sub-categories");
const cats = await all("categories", "id,name,sort,art_svg");
const subs = await all("subcategories", "id,category_id,name,sort");
const products = await all("products", "id,category_id,subcategory_id,name,options,brands,option_info,unit,hsn,gst_rate,active,image_path");
const catIds = new Set(cats.map((c) => c.id)), subById = new Map(subs.map((s) => [s.id, s]));
const missingCats = CATEGORIES.filter((c) => !catIds.has(c)), extraCats = cats.map((c) => c.id).filter((c) => !CATEGORIES.includes(c));
if (missingCats.length) { bad(`Missing categories: ${missingCats.join(", ")}`); todo.add("Run supabase/migrations/0006_catalogue_structure.sql in the Supabase SQL editor"); }
else ok(`${cats.length} categories`);
if (extraCats.length) warn(`Categories from the old structure still present: ${extraCats.join(", ")} (0006 removes them when empty)`);
const noArt = cats.filter((c) => !c.art_svg).map((c) => c.id);
if (noArt.length) warn(`Categories with no picture: ${noArt.join(", ")}`);
const orphanSubs = subs.filter((s) => !catIds.has(s.category_id)).map((s) => s.id);
if (orphanSubs.length) bad(`Sub-categories in a category that does not exist: ${list(orphanSubs)}`);
const active = products.filter((p) => p.active);
const used = new Set(active.map((p) => p.subcategory_id));
const emptySubs = subs.filter((s) => !used.has(s.id)).map((s) => s.id);
ok(`${subs.length} sub-categories${subs.length < EXPECT.subs ? ` (expected ${EXPECT.subs})` : ""}`);
if (subs.length < EXPECT.subs) todo.add("Run supabase/migrations/0006_catalogue_structure.sql in the Supabase SQL editor");
if (emptySubs.length) warn(`Sub-categories with no active products (hidden in the shop): ${list(emptySubs)}`);

head("3. Products");
ok(`${active.length} active products, ${products.length - active.length} switched off`);
if (active.length < EXPECT.products) { bad(`Fewer active products than expected (${EXPECT.products})`); todo.add("Run supabase/seed.sql and supabase/data/polycab_2026_12.sql in the SQL editor, then: npm run load:prices"); }
const retired = active.filter((p) => RETIRED.includes(p.id)).map((p) => p.id);
if (retired.length) { bad(`Old catch-all products still on sale: ${retired.join(", ")}`); todo.add("Run: npm run load:prices"); }
const wrongSub = active.filter((p) => !subById.has(p.subcategory_id)).map((p) => p.id);
if (wrongSub.length) bad(`Products in a sub-category that does not exist: ${list(wrongSub)}`);
const mismatch = active.filter((p) => subById.has(p.subcategory_id) && subById.get(p.subcategory_id).category_id !== p.category_id).map((p) => p.id);
if (mismatch.length) bad(`Products whose category and sub-category disagree: ${list(mismatch)}`);
const noOpts = active.filter((p) => !Array.isArray(p.options) || !p.options.length).map((p) => p.id);
if (noOpts.length) warn(`Products with no sizes / catalogue numbers: ${list(noOpts)}`);
const dupOpts = active.filter((p) => Array.isArray(p.options) && new Set(p.options).size !== p.options.length).map((p) => p.id);
if (dupOpts.length) warn(`Products listing the same size / catalogue number twice: ${list(dupOpts)}`);
const noHsn = active.filter((p) => !p.hsn).map((p) => p.id);
if (noHsn.length) warn(`${noHsn.length} products have no HSN code (needed on GST invoices): ${list(noHsn, 6)}`);
const names = new Map(); for (const p of active) { const n = p.name.trim().toLowerCase(); names.set(n, [...(names.get(n) || []), p.id]); }
const dupNames = [...names.values()].filter((ids) => ids.length > 1).map((ids) => ids.join(" = "));
if (dupNames.length) warn(`Products with the same name: ${list(dupNames, 5)}`);
const optCount = active.reduce((n, p) => n + (p.options?.length || 0), 0);
ok(`${optCount.toLocaleString("en-IN")} sizes / catalogue numbers in all`);
const withPhoto = active.filter((p) => p.image_path);
ok(`${withPhoto.length} products have a photo; the rest show the line drawing`);
if (withPhoto.length) {
  const broken = [];
  for (const p of withPhoto) {
    const r = await fetch(`${url}/storage/v1/object/public/product-images/${p.image_path.split("/").map(encodeURIComponent).join("/")}`, { method: "HEAD" }).catch(() => null);
    if (!r || !r.ok) broken.push(p.id);
  }
  if (broken.length) bad(`Photos that do not open: ${list(broken)}`); else ok("Every photo opens");
}

// ---------------------------------------------------------------- 4. prices
head("4. Public list prices");
const prices = await all("list_prices", "id,product_id,option,brand,price,mrp");
const prodById = new Map(products.map((p) => [p.id, p]));
ok(`${prices.length.toLocaleString("en-IN")} prices`);
if (prices.length < EXPECT.prices) { bad(`The brand price lists are not fully loaded (expected about 17,900)`); todo.add(prices < 746 ? "Run supabase/data/polycab_2026_12.sql in the SQL editor, then: npm run load:prices" : "Run: npm run load:prices"); }
const priced = new Set(prices.map((r) => r.product_id));
const offPriced = [...new Set(prices.filter((r) => !prodById.get(r.product_id)?.active).map((r) => r.product_id))];
if (offPriced.length) warn(`Prices on switched-off products (not shown): ${list(offPriced)}`);
const badOpt = prices.filter((r) => r.option && !(prodById.get(r.product_id)?.options || []).includes(r.option));
if (badOpt.length) bad(`${badOpt.length} prices for a size / catalogue number the product does not list (never shown), e.g. ${list(badOpt.map((r) => `${r.product_id} ${r.option}`), 4)}`);
const badBrand = prices.filter((r) => r.brand && !(prodById.get(r.product_id)?.brands || []).includes(r.brand));
if (badBrand.length) bad(`${badBrand.length} prices for a brand the product does not list, e.g. ${list(badBrand.map((r) => `${r.product_id} ${r.brand}`), 4)}`);
const odd = prices.filter((r) => Number(r.price) < 1 || Number(r.price) > 5e7);
if (odd.length) warn(`${odd.length} prices look wrong (under ₹1 or over ₹5 crore), e.g. ${list(odd.map((r) => `${r.product_id} ${r.option}`), 4)}`);
const bigOff = prices.filter((r) => r.mrp && Number(r.price) < Number(r.mrp) * 0.2);
if (bigOff.length) warn(`${bigOff.length} prices are more than 80% below list price, e.g. ${list(bigOff.map((r) => `${r.product_id} ${r.option}`), 4)}`);
const noPrice = active.filter((p) => !priced.has(p.id));
ok(`${active.length - noPrice.length} products have prices; ${noPrice.length} show "Price on request"`);
const byCat = {}; for (const p of noPrice) byCat[p.category_id] = (byCat[p.category_id] || 0) + 1;
if (noPrice.length) note(`Without prices, by category: ${Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${n}`).join(", ")}`);
const unpricedNos = active.filter((p) => priced.has(p.id) && Object.keys(p.option_info || {}).length).map((p) => {
  const have = new Set(prices.filter((r) => r.product_id === p.id).map((r) => r.option));
  return have.has("") ? 0 : p.options.filter((o) => !have.has(o)).length;
}).reduce((a, b) => a + b, 0);
if (unpricedNos) note(`${unpricedNos.toLocaleString("en-IN")} catalogue numbers inside priced products have no price yet`);

// ---------------------------------------------------------------- 5. customers, orders
head("5. Customers, quotes and orders");
const staff = (await count("profiles", (q) => q.eq("is_staff", true))) ?? 0;
const users = (await count("profiles")) ?? 0;
if (!staff) { bad("No staff login yet: nobody can open Admin"); todo.add("Sign up in the shop with your email, then make yourself staff (SETUP-LOCAL.md, step 6)"); }
else ok(`${users} user(s), ${staff} with staff access`);
const comp = await all("companies", "id,status");
const cs = comp.reduce((m, c) => ((m[c.status] = (m[c.status] || 0) + 1), m), {});
ok(`${comp.length} companies${comp.length ? ` (${Object.entries(cs).map(([k, v]) => `${v} ${k}`).join(", ")})` : ""}`);
if (cs.pending) warn(`${cs.pending} company account(s) waiting for approval (Admin → Companies)`);
const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const cp = await all("customer_prices", "id,product_id,option,brand,valid_until,company_id");
const cpExpired = cp.filter((r) => r.valid_until && r.valid_until < today).length;
const cpBadOpt = cp.filter((r) => r.option && !(prodById.get(r.product_id)?.options || []).includes(r.option)).length;
ok(`${cp.length} account prices${cpExpired ? `, ${cpExpired} expired` : ""}`);
if (cpBadOpt) bad(`${cpBadOpt} account prices for a size / catalogue number the product no longer lists`);
const rfqs = (await count("rfqs")) ?? 0, quotes = (await count("quotes")) ?? 0;
ok(`${rfqs} enquiries (RFQs), ${quotes} quotes sent`);
const orders = await all("orders", "id,status,payment_status");
const os = orders.reduce((m, o) => ((m[o.status] = (m[o.status] || 0) + 1), m), {});
ok(`${orders.length} orders${orders.length ? ` (${Object.entries(os).map(([k, v]) => `${v} ${k}`).join(", ")})` : ""}`);
const ordItems = await all("order_items", "id,order_id");
const ordIds = new Set(orders.map((o) => o.id));
const emptyOrders = orders.filter((o) => !ordItems.some((i) => i.order_id === o.id)).length;
if (emptyOrders) bad(`${emptyOrders} order(s) with no lines`);
const orphanItems = ordItems.filter((i) => !ordIds.has(i.order_id)).length;
if (orphanItems) bad(`${orphanItems} order lines with no order`);
const paidNot = orders.filter((o) => o.payment_status === "paid" && o.status === "pending_payment").length;
if (paidNot) warn(`${paidNot} paid order(s) still marked "waiting for payment"`);
const inv = (await count("invoices")) ?? 0;
ok(`${inv} invoices`);

// ---------------------------------------------------------------- 6. errors
head("6. Errors logged by the shop (last 7 days)");
const since = new Date(Date.now() - 7 * 864e5).toISOString();
const { data: errs } = await db.from("error_log").select("at,path,kind,message").gte("at", since).order("at", { ascending: false }).limit(500);
if (!errs?.length) ok("No errors");
else {
  warn(`${errs.length} error(s). Most frequent:`);
  const g = new Map();
  for (const e of errs) { const k = `${e.kind} ${e.path} — ${e.message.split("\n")[0].slice(0, 140)}`; const v = g.get(k) || { n: 0, last: e.at }; v.n++; g.set(k, v); }
  [...g.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 8).forEach(([k, v]) => note(`${v.n}× ${k}  (last ${new Date(v.last).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })})`));
}

// ---------------------------------------------------------------- 7. storage
head("7. Storage");
const { data: buckets, error: be } = await db.storage.listBuckets();
if (be) warn(`Could not list storage buckets: ${be.message}`);
else for (const b of ["product-images", "boq"]) {
  const f = buckets.find((x) => x.id === b);
  if (f) ok(`Bucket ${b}${f.public ? " (public)" : " (private)"}`);
  else if (b === "product-images") { bad("Bucket product-images missing"); todo.add("Run supabase/migrations/0004_product_images.sql in the Supabase SQL editor"); }
  else warn(`Bucket ${b} missing (BOQ uploads will fail)`);
}

// ---------------------------------------------------------------- summary
console.log(`\n${problems ? `✗ ${problems} problem(s)` : "✓ No problems"}${warnings ? `, ${warnings} thing(s) to look at` : ""}.`);
if (todo.size) { console.log("\nTo fix:"); [...todo].forEach((s, i) => console.log(`  ${i + 1}. ${s}`)); }
console.log("");
process.exit(problems ? 1 : 0);
