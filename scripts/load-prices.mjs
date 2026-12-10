#!/usr/bin/env node
// Loads a generated price-list file (data/pricelists/*.json) into Supabase, in batches.
//
//   npm run load:prices                                   (loads data/pricelists/combined_2026_12.json)
//   npm run load:prices -- data/pricelists/other.json
//
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local, and migration 0003 run first.
// Safe to re-run: products are updated in place and each product's prices from this file are replaced.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const file = process.argv[2] || "data/pricelists/combined_2026_12.json";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Fill in .env.local first."); process.exit(1); }
const db = createClient(url, key, { auth: { persistSession: false } });
const data = JSON.parse(readFileSync(file, "utf8"));
const fail = (what, e) => { console.error(`\n${what} failed: ${e.message}`); process.exit(1); };
const chunks = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const say = (s) => process.stdout.write(s);

{ const { error } = await db.from("products").select("option_info").limit(1);
  if (error) fail("Checking migration 0003. Run supabase/migrations/0003_catalogue_numbers.sql in the SQL editor of the project in .env.local. If you already did, run  notify pgrst, 'reload schema';  there, wait 10 seconds and try again", error); }

say(`Loading ${file}\n`);
if (data.categories?.length) {
  say("  categories… ");
  const { error } = await db.from("categories").upsert(data.categories, { onConflict: "id" }); if (error) fail("Categories", error);
  say(`${data.categories.length}\n`);
}
say("  sub-categories… ");
{ const { error } = await db.from("subcategories").upsert(data.subcategories, { onConflict: "id" }); if (error) fail("Sub-categories", error); }
say(`${data.subcategories.length}\n  products… `);
for (const part of chunks(data.products, 4)) {
  const { error } = await db.from("products").upsert(part, { onConflict: "id" });
  if (error) fail("Products", error);
}
say(`${data.products.length}\n  existing products given another brand… `);
for (const e of data.existing) {
  const { data: p, error } = await db.from("products").select("options,brands").eq("id", e.id).maybeSingle();
  if (error) fail(`Reading ${e.id}`, error);
  if (!p) { say(`(skipped ${e.id}: not in the database) `); continue; }
  const options = [...p.options, ...e.options.filter((o) => !p.options.includes(o))];
  const brands = p.brands.includes(e.brand) ? p.brands : [...p.brands, e.brand];
  const { error: e2 } = await db.from("products").update({ options, brands }).eq("id", e.id);
  if (e2) fail(`Updating ${e.id}`, e2);
}
say(`${data.existing.length}\n  clearing old prices… `);
for (const part of chunks(data.catalogue_products, 50)) {
  const { error } = await db.from("list_prices").delete().in("product_id", part); if (error) fail("Clearing prices", error);
}
for (const e of data.existing) {
  const { error } = await db.from("list_prices").delete().eq("product_id", e.id).eq("brand", e.brand); if (error) fail("Clearing prices", error);
}
say("done\n  prices… ");
let n = 0;
for (const part of chunks(data.list_prices, 1000)) {
  const { error } = await db.from("list_prices").upsert(part, { onConflict: "product_id,option,brand" });
  if (error) fail("Prices", error);
  n += part.length; say(`\r  prices… ${n} / ${data.list_prices.length}`);
}
const { count } = await db.from("list_prices").select("*", { count: "exact", head: true });
const { count: pc } = await db.from("products").select("*", { count: "exact", head: true });
console.log(`\nDone. The database now has ${pc} products and ${count} list prices. The shop shows the change within 5 minutes.`);
