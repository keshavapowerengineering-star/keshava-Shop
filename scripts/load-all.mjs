#!/usr/bin/env node
// Brings the shop's database fully up to date in one go:  npm run load:all
//
//   1. the set-up files (supabase/migrations) that the database is missing,
//   2. the catalogue (seed.sql) if it has no products yet,
//   3. all brand price lists (Polycab, ABB, Siemens, Legrand, Bonfiglioli, Finolex),
// then tells the Supabase API to re-read the tables and prints what is there.
//
// It talks to the database directly, so it needs the database connection string (Supabase: Connect -> Session pooler),
// not the API keys. It asks for it once and can keep it in .env.local (never committed) as SUPABASE_DB_URL.
// Every file it runs is safe to run again.
import { readFileSync, existsSync, appendFileSync, readdirSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import pg from "pg";

const say = (s = "") => console.log(s);
const ENV = ".env.local";

async function ask(q) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const a = (await rl.question(q)).trim();
  rl.close();
  return a;
}

let url = process.env.SUPABASE_DB_URL || "";
if (!url) {
  say("\nThis needs your Supabase database connection string:");
  say("  supabase.com → your project → Connect (at the top) → Connection string → Session pooler → copy.");
  say("  Replace [YOUR-PASSWORD] in it with your database password (Project Settings → Database to reset it).\n");
  url = (await ask("Paste it here and press Enter: ")).replace(/^["']|["']$/g, "");
  if (!/^postgres(ql)?:\/\//.test(url)) { say("\n✗ That doesn't look like a connection string (it starts with postgresql://). Nothing was changed.\n"); process.exit(1); }
  if (/\[YOUR-PASSWORD\]/i.test(url)) { say("\n✗ Put your database password in place of [YOUR-PASSWORD] first. Nothing was changed.\n"); process.exit(1); }
  if ((await ask("Keep it in .env.local so you are not asked again? (y/n) ")).toLowerCase().startsWith("y")) {
    appendFileSync(ENV, `\n# Database connection string, for npm run load:all (never commit this file)\nSUPABASE_DB_URL="${url}"\n`);
    say("  Saved in .env.local.");
  }
}

// Which project? Must be the same one as the shop's address in .env.local.
const apiRef = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").match(/https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1];
const dbRef = url.match(/postgres\.([a-z0-9]+):/)?.[1] || url.match(/db\.([a-z0-9]+)\.supabase\.co/)?.[1];
if (apiRef && dbRef && apiRef !== dbRef) {
  say(`\n✗ This connection string is for project ${dbRef}, but the shop (.env.local) uses project ${apiRef}.`);
  say("  Copy the connection string from the same project, or fix NEXT_PUBLIC_SUPABASE_URL. Nothing was changed.\n");
  process.exit(1);
}

const local = /@(localhost|127\.0\.0\.1)|host=\//i.test(url);
const db = new pg.Client({ connectionString: url, ssl: local ? false : { rejectUnauthorized: false }, statement_timeout: 0 });
try { await db.connect(); }
catch (e) {
  say(`\n✗ Could not connect: ${e.message}`);
  if (/password/i.test(e.message)) say("  The password in the connection string is wrong. Reset it under Project Settings → Database.");
  else if (/ENOTFOUND|EAI_AGAIN|timeout/i.test(e.message)) say("  Check your internet connection, and use the Session pooler string (the Direct one often does not work at home).");
  process.exit(1);
}
say("\nConnected. Checking what the database has…");

const one = async (sql) => (await db.query(sql)).rows[0];
const has = async (table, column) => column
  ? (await one(`select count(*)::int n from information_schema.columns where table_schema='public' and table_name='${table}' and column_name='${column}'`)).n > 0
  : (await one(`select to_regclass('public.${table}') is not null as ok`)).ok;

const steps = [];
if (!(await has("products"))) steps.push("supabase/migrations/0001_init.sql");
if (!(await has("products", "brands")) || !(await has("list_prices"))) steps.push("supabase/migrations/0002_brands_list_prices.sql");
// 0003-0006 are safe to run again; always run them so a half-applied set is completed.
steps.push("supabase/migrations/0003_catalogue_numbers.sql", "supabase/migrations/0004_product_images.sql",
  "supabase/migrations/0005_rate_limits_and_errors.sql");
const noProducts = !(await has("products")) || (await one("select count(*)::int n from products")).n === 0;
if (noProducts) steps.push("supabase/seed.sql");
steps.push("supabase/migrations/0006_catalogue_structure.sql", "supabase/migrations/0007_offers.sql", "supabase/data/polycab_2026_12.sql",
  ...readdirSync("supabase/data").filter((f) => /^combined_2026_12_part\d+\.sql$/.test(f)).sort().map((f) => `supabase/data/${f}`));

for (const [i, f] of steps.entries()) {
  if (!existsSync(f)) { say(`\n✗ ${f} is missing. Run  git pull  in this folder first.\n`); process.exit(1); }
  process.stdout.write(`  ${String(i + 1).padStart(2)}/${steps.length}  ${f} … `);
  try { await db.query(readFileSync(f, "utf8")); say("done"); }
  catch (e) {
    say("FAILED");
    say(`\n✗ ${e.message}${e.position ? ` (at character ${e.position})` : ""}`);
    say("  Nothing after this file was run. Send this message to whoever set up the shop.\n");
    await db.end(); process.exit(1);
  }
}
await db.query("notify pgrst, 'reload schema'");   // so the shop sees the new columns straight away

const r = await one(`select
  (select count(*)::int from categories) cats, (select count(*)::int from subcategories) subs,
  (select count(*)::int from products where active) products, (select count(*)::int from list_prices) prices,
  (select count(*)::int from products p where active and exists (select 1 from list_prices l where l.product_id = p.id)) priced`);
const brands = (await db.query(`select b, count(*)::int n from list_prices l, lateral (select coalesce(nullif(l.brand,''),'any brand') b) x group by b order by n desc`)).rows;
await db.end();

say(`\n✓ Done. ${r.cats} categories, ${r.subs} sub-categories, ${r.products} active products, ${r.prices.toLocaleString("en-IN")} prices.`);
say(`  ${r.priced} products have a price and show in the shop; the rest stay hidden until they get one.`);
say(`  Prices by brand: ${brands.map((x) => `${x.b} ${x.n.toLocaleString("en-IN")}`).join(", ")}`);
say("\nNow restart the shop (Ctrl + C, then  npm run dev ). The new items appear within 5 minutes; reload with Cmd + Shift + R.\n");
