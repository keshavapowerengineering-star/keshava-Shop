#!/usr/bin/env node
// Uploads a folder of product photos to Supabase and sets them on the products.
//
//   npm run load:images -- ~/Desktop/shop-photos --allowed
//   npm run load:images -- ~/Desktop/siemens --allowed --credit "Photo: Siemens"
//
// Name each file after the product code (the end of its web address /p/<code>), e.g. siemens-3va-mccb.jpg,
// frls-wire.png. JPG, PNG or WebP, up to 2 MB each; square on a white background looks best.
// --allowed   confirms you took these photos or the brands allow you to use them (required)
// --credit    text shown under each photo; without it, single-brand products get "Photo: <brand>"
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local, and migration 0004 run first.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, extname, basename } from "node:path";
import { createClient } from "@supabase/supabase-js";

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith("--") && args[args.indexOf(a) - 1] !== "--credit");
const credit = args.includes("--credit") ? args[args.indexOf("--credit") + 1] || "" : null;
if (!dir) { console.error("Usage: npm run load:images -- <folder of photos> --allowed [--credit \"Photo: Brand\"]"); process.exit(1); }
if (!args.includes("--allowed")) {
  console.error("Only upload photos you took, or that the brand has allowed you to use (for example under your dealer agreement).\nIf that is so, run again with --allowed.");
  process.exit(1);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Fill in .env.local first."); process.exit(1); }
const db = createClient(url, key, { auth: { persistSession: false } });
const TYPES = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };

const { data: prods, error } = await db.from("products").select("id,brands,image_path");
if (error) { console.error("Reading products failed (has migration 0004 been run?):", error.message); process.exit(1); }
const byId = new Map(prods.map((p) => [p.id, p]));

let ok = 0;
const skipped = [];
for (const name of readdirSync(dir).sort()) {
  const ext = extname(name).toLowerCase(), file = join(dir, name);
  if (name.startsWith(".") || !statSync(file).isFile()) continue;
  const id = basename(name, extname(name)).toLowerCase().replace(/^kis-/, "");
  const p = byId.get(id);
  if (!TYPES[ext]) { skipped.push(`${name}: not a JPG, PNG or WebP`); continue; }
  if (!p) { skipped.push(`${name}: no product with code “${id}”`); continue; }
  const size = statSync(file).size;
  if (size > 2 * 1024 * 1024) { skipped.push(`${name}: larger than 2 MB`); continue; }
  const path = `${id}/${Date.now()}${ext === ".jpeg" ? ".jpg" : ext}`;
  const { error: up } = await db.storage.from("product-images").upload(path, readFileSync(file), { contentType: TYPES[ext], cacheControl: "31536000" });
  if (up) { skipped.push(`${name}: upload failed (${up.message})`); continue; }
  const image_credit = credit ?? (p.brands?.length === 1 ? `Photo: ${p.brands[0]}` : "");
  const { error: e2 } = await db.from("products").update({ image_path: path, image_credit }).eq("id", id);
  if (e2) { skipped.push(`${name}: saving failed (${e2.message})`); continue; }
  if (p.image_path) await db.storage.from("product-images").remove([p.image_path]);
  ok++; console.log(`  ✓ ${name} → ${id}`);
}
console.log(`\n${ok} photo(s) set.${skipped.length ? ` ${skipped.length} skipped:\n  ` + skipped.join("\n  ") : ""}\nThe shop shows them within 5 minutes.`);
