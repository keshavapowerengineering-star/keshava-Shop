#!/usr/bin/env node
// One-step local setup:  npm run setup
//
// 1. Checks Node and the installed packages.
// 2. Asks which database to use:
//      online  - your free Supabase project at supabase.com (no Docker needed)
//      mac     - Supabase running on this Mac in Docker (`npx supabase start` first)
// 3. Writes .env.local (an existing one is kept as .env.local.backup).
// 4. Checks the database: tables, the five migrations, products and prices, and says what is missing.
//
// For tests: node scripts/setup-local.mjs --url URL --anon KEY --secret KEY [--email E] [--yes]
import { existsSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { stdin, stdout, argv, exit } from "node:process";

const ok = (s) => console.log(`  ✓ ${s}`), bad = (s) => console.log(`  ✗ ${s}`), note = (s) => console.log(`    ${s}`);
const arg = (n) => { const i = argv.indexOf(`--${n}`); return i > 0 ? argv[i + 1] : undefined; };
const rl = createInterface({ input: stdin, output: stdout });
const ask = async (q, def = "") => ((await rl.question(`${q}${def ? ` [${def}]` : ""}: `)).trim() || def);

console.log("\nKeshava shop: local setup\n");

// 1. Node and packages
const major = Number(process.versions.node.split(".")[0]);
if (major < 20) { bad(`Node ${process.versions.node} is too old. Install Node 22: brew install node@22`); exit(1); }
ok(`Node ${process.versions.node}`);
if (!existsSync("node_modules/next")) {
  console.log("  Installing packages (npm install), about a minute…");
  execSync("npm install", { stdio: "inherit" });
}
ok("Packages installed");

// 2. Which database
let url = arg("url"), anon = arg("anon"), secret = arg("secret"), email = arg("email");
if (!url) {
  console.log("\nWhich database should the shop use on this Mac?");
  console.log("  1) Online: your free Supabase project at supabase.com (recommended, no Docker needed)");
  console.log("  2) This Mac: Supabase in Docker (run `npx supabase start` first)");
  const mode = await ask("Type 1 or 2", "1");
  if (mode === "2") {
    let env = "";
    try { env = execSync("npx supabase status -o env", { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); }
    catch (e) {
      bad("Local Supabase is not running.");
      note(String(e.stderr || e.message).split("\n").find((l) => l.trim()) || "");
      note("Open Docker Desktop, run `npx supabase start`, wait for it to finish, then run `npm run setup` again.");
      note("No Docker? Choose 1 (online Supabase) instead.");
      exit(1);
    }
    const v = Object.fromEntries(env.split("\n").map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/)).filter(Boolean).map((m) => [m[1], m[2]]));
    url = v.API_URL; anon = v.PUBLISHABLE_KEY || v.ANON_KEY; secret = v.SECRET_KEY || v.SERVICE_ROLE_KEY;
    if (!url || !anon || !secret) { bad("Could not read the local keys from `npx supabase status`. Copy them in by hand (choose 1)."); exit(1); }
    ok(`Local Supabase found at ${url}`);
  } else {
    console.log("\nIn supabase.com: your project → Project Settings → API (or API Keys).");
    console.log("Paste each value here. They stay on this Mac, in .env.local; never send them to anyone.\n");
    url = await ask("Project URL (https://….supabase.co)");
    anon = await ask("Publishable key (sb_publishable_…)");
    secret = await ask("Secret key (sb_secret_…)");
  }
}
if (!/^https?:\/\/.+/.test(url || "")) { bad("That Project URL does not look right. It starts with https://"); exit(1); }
email = email || (argv.includes("--yes") ? "" : await ask("Shop contact email (shown on the site, optional)", ""));

// 3. Write .env.local
const keep = existsSync(".env.local") ? readFileSync(".env.local", "utf8") : "";
const set = { NEXT_PUBLIC_SITE_URL: "http://localhost:3000", NEXT_PUBLIC_SUPABASE_URL: url.replace(/\/$/, ""), NEXT_PUBLIC_SUPABASE_ANON_KEY: anon, SUPABASE_SERVICE_ROLE_KEY: secret, SITE_EMAIL: email || "" };
let text = existsSync(".env.example") ? readFileSync(".env.example", "utf8") : "";
for (const [k, v] of Object.entries(set)) {
  const line = `${k}=${v}`;
  text = new RegExp(`^${k}=.*$`, "m").test(text) ? text.replace(new RegExp(`^${k}=.*$`, "m"), line) : `${text}\n${line}\n`;
}
// keep any other values already in .env.local (Cashfree test keys, email, bot check)
for (const l of keep.split("\n")) {
  const m = l.match(/^([A-Z_]+)=(.+)$/);
  if (m && !(m[1] in set) && m[2].replace(/#.*/, "").trim()) text = text.replace(new RegExp(`^${m[1]}=.*$`, "m"), `${m[1]}=${m[2]}`);
}
if (keep) copyFileSync(".env.local", ".env.local.backup");
writeFileSync(".env.local", text);
ok(`.env.local written${keep ? " (the old one is saved as .env.local.backup)" : ""}`);

// 4. Check the database
console.log("\nChecking the database…");
const { createClient } = await import("@supabase/supabase-js");
const db = createClient(set.NEXT_PUBLIC_SUPABASE_URL, secret, { auth: { persistSession: false } });
const head = { count: "exact", head: true };
const todo = [];
const t = await db.from("products").select("id", head);
if (t.error) {
  bad(`Cannot read the database: ${t.error.message}`);
  todo.push("Fix the connection above, then run npm run setup again");
  if (/fetch failed|ENOTFOUND|ECONNREFUSED/i.test(t.error.message)) note("Check the Project URL, and your internet connection (or that local Supabase is running).");
  else if (/Invalid API key|JWT|apikey/i.test(t.error.message)) note("Check the secret key: copy it again from Supabase → Project Settings → API.");
  else todo.splice(0, 1, "Run supabase/migrations/0001_init.sql and 0002_brands_list_prices.sql in the Supabase SQL editor");
} else ok("Connected; the tables exist");
if (!t.error) {
  for (const [file, check] of [
    ["0002_brands_list_prices.sql", () => db.from("list_prices").select("id", head)],
    ["0003_catalogue_numbers.sql", () => db.from("products").select("option_info").limit(1)],
    ["0004_product_images.sql", () => db.from("products").select("image_path").limit(1)],
    ["0005_rate_limits_and_errors.sql", () => db.from("error_log").select("id", head)],
    ["0006_catalogue_structure.sql", async () => { const r = await db.from("categories").select("id").eq("id", "circuit-protection").maybeSingle(); return r.error ? r : r.data ? r : { error: { message: "not run" } }; }],
    ["0007_offers.sql", () => db.from("offers").select("id", head)],
  ]) {
    const r = await check();
    if (r.error) { bad(`Migration ${file} not run yet`); todo.push(`Run supabase/migrations/${file} in the Supabase SQL editor`); }
    else ok(`Migration ${file}`);
  }
  const [p, lp] = await Promise.all([db.from("products").select("id", head), db.from("list_prices").select("id", head)]);
  const products = p.count ?? 0, prices = lp.count ?? 0;
  const { count: retired } = await db.from("products").select("id", head).in("id", ["abb-other", "siemens-other"]).eq("active", true);
  if (retired) todo.push("Run: npm run load:prices (moves catalogue numbers into the new product lines)");
  if (products === 0) { bad("No products yet"); todo.push("Run supabase/seed.sql, then supabase/data/polycab_2026_12.sql, in the SQL editor"); }
  else if (products < 195 || prices < 17000) {
    bad(`${products} products and ${prices} prices: the brand price lists are not loaded yet`);
    todo.push(prices < 746 ? "Run supabase/data/polycab_2026_12.sql in the SQL editor, then: npm run load:prices" : "Run: npm run load:prices");
  } else ok(`${products} products and ${prices} prices`);
  const { data: staff } = await db.from("profiles").select("email").eq("is_staff", true).limit(3);
  if (staff?.length) ok(`Staff login: ${staff.map((s) => s.email).join(", ")}`);
  else todo.push("Start the shop, sign up with your email, then make yourself staff (see SETUP-LOCAL.md, step 6)");
}

console.log(todo.length ? "\nStill to do:" : "\nAll set.");
todo.forEach((s, i) => console.log(`  ${i + 1}. ${s}`));
console.log("\nStart the shop with:  npm run dev   then open http://localhost:3000\n");
rl.close();
