#!/usr/bin/env node
// Checks the Cashfree payment set-up in .env.local and prints what is wrong, in plain words.
//
//   npm run check:pay
//
// Prints no keys. In test (sandbox) mode it also opens one ₹1 test order at Cashfree, which is never charged.
// In live (production) mode it only checks that Cashfree accepts the keys; it creates nothing.
const env = process.env.CASHFREE_ENV === "production" ? "production" : "sandbox";
const id = process.env.CASHFREE_CLIENT_ID || "", secret = process.env.CASHFREE_CLIENT_SECRET || "";
const version = process.env.CASHFREE_API_VERSION || "2026-01-01";
const base = env === "production" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg";
let problems = 0;
const ok = (s) => console.log(`  ✓ ${s}`), bad = (s) => { console.log(`  ✗ ${s}`); problems++; }, note = (s) => console.log(`      ${s}`);

console.log(`\nKeshava shop: payment check (Cashfree ${env === "production" ? "LIVE" : "test"} mode)\n`);
if (process.env.CASHFREE_ENV && !["sandbox", "production"].includes(process.env.CASHFREE_ENV)) bad(`CASHFREE_ENV is "${process.env.CASHFREE_ENV}"; it must be sandbox or production. Using sandbox.`);
if (!id || !secret) {
  bad("CASHFREE_CLIENT_ID and/or CASHFREE_CLIENT_SECRET are empty in .env.local.");
  note("Cashfree dashboard → switch to Test mode → Developers → API keys. Copy the App ID and Secret key into .env.local:");
  note("CASHFREE_ENV=sandbox   CASHFREE_CLIENT_ID=...   CASHFREE_CLIENT_SECRET=...");
  note("Then stop and restart the shop (npm run dev) so it reads them.");
  process.exit(1);
}
ok("Keys are filled in.");
const looksProd = /_PROD_|^prod/i.test(id) || /_prod_/i.test(secret);
if (env === "sandbox" && looksProd) bad("These look like LIVE keys but CASHFREE_ENV is sandbox. Use the Test keys, or set CASHFREE_ENV=production.");
if (env === "production" && /test/i.test(id)) bad("These look like TEST keys but CASHFREE_ENV is production.");

const h = { "x-client-id": id, "x-client-secret": secret, "x-api-version": version, "content-type": "application/json", accept: "application/json" };
async function call(path, init = {}) {
  try { const r = await fetch(base + path, { ...init, headers: h }); return { status: r.status, json: await r.json().catch(() => ({})) }; }
  catch (e) { return { status: 0, json: { message: e.cause?.code || e.message } }; }
}

// 1. Do Cashfree accept the keys? (asks for an order that does not exist: 404 = keys fine, 401 = keys refused)
const a = await call(`/orders/keshava-key-check-${Date.now()}`);
if (a.status === 0) { bad(`Could not reach Cashfree (${a.json.message}). Check the internet connection.`); process.exit(1); }
if (a.status === 401 || a.status === 403) {
  bad(`Cashfree refused the keys: ${a.json.message || a.status}`);
  note(env === "sandbox" ? "Use the keys from the Test (sandbox) dashboard, not the live one, and check nothing extra was pasted (spaces, quotes)."
                         : "Use the keys from the live (production) dashboard, and check nothing extra was pasted.");
  process.exit(1);
}
if (a.status === 404) ok("Cashfree accepts the keys.");
else bad(`Unexpected answer from Cashfree (${a.status}): ${a.json.message || ""}`);
if (a.status === 400 && /version/i.test(a.json.message || "")) note(`CASHFREE_API_VERSION=${version} was refused; try CASHFREE_API_VERSION=2025-01-01.`);

// 2. Test mode only: open a ₹1 test order the same way the shop does (never charged)
if (env === "sandbox") {
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  const b = await call("/orders", { method: "POST", body: JSON.stringify({
    order_id: `keshava-check-${Date.now().toString(36)}`, order_amount: 1, order_currency: "INR",
    customer_details: { customer_id: "keshava_check", customer_phone: "9999999999", customer_name: "Payment check" },
    order_meta: { return_url: `${site}/cart` }, order_note: "Keshava shop set-up check (test mode, not charged)",
  }) });
  if (b.status === 200 && b.json.payment_session_id) ok("A ₹1 test order opened at Cashfree, so the payment window can open.");
  else { bad(`Cashfree would not open a test order (${b.status}): ${b.json.message || "no reason given"}`); if (b.json.code) note(`Cashfree code: ${b.json.code}`); }
}

console.log(problems ? `\n${problems} problem(s) found. Fix them, restart the shop, and run npm run check:pay again.\n`
                     : `\nAll good. In the shop: log in, make sure your account has a 10-digit mobile number, add items to the cart and press Pay now.\n${env === "sandbox" ? "Use Cashfree's test card / UPI details (cashfree.com/docs → Test data). Nothing is charged.\n" : ""}`);
process.exit(problems ? 1 : 0);
