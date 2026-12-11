import type { Product } from "../lib/types";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { writeFileSync } from "node:fs";
import { validateGSTIN, priceLines, financialYear, r2 } from "../lib/gst";
import { amountInWords } from "../lib/money";
import { cfVerifyWebhook, cfOrderIdFor } from "../lib/cashfree";
import { invoicePdf, pdfSafe } from "../lib/invoice-pdf";

test("GSTIN: Keshava's own GSTIN is valid", () => {
  const r = validateGSTIN("21aamck1936a1z1");
  assert.equal(r.ok, true);
  if (r.ok) { assert.equal(r.gstin, "21AAMCK1936A1Z1"); assert.equal(r.stateCode, "21"); }
});
test("GSTIN: wrong check digit, bad state and bad format are refused", () => {
  assert.equal(validateGSTIN("21AAMCK1936A1Z2").ok, false);
  assert.equal(validateGSTIN("99AAMCK1936A1Z1").ok, false);
  assert.equal(validateGSTIN("21AAMCK1936").ok, false);
});

test("GST: intra-state (Odisha) splits CGST + SGST", () => {
  const { lines, totals } = priceLines([{ qty: 3, rate: 1234.56, gst_rate: 18 }, { qty: 10, rate: 85.5, gst_rate: 18 }], "21");
  assert.equal(lines[0].taxable, 3703.68);
  assert.equal(totals.subtotal, 4558.68);
  assert.equal(totals.cgst, totals.sgst);
  assert.equal(totals.igst, 0);
  assert.equal(totals.total, r2(totals.subtotal + totals.cgst + totals.sgst));
  assert.equal(totals.intraState, true);
});
test("GST: inter-state is IGST only", () => {
  const { totals } = priceLines([{ qty: 2, rate: 100, gst_rate: 18 }, { qty: 1, rate: 50, gst_rate: 5 }], "20");
  assert.deepEqual([totals.subtotal, totals.cgst, totals.sgst, totals.igst, totals.total], [250, 0, 0, 38.5, 288.5]);
});
test("GST: fractional quantities (cable metres) round to paise", () => {
  const { lines } = priceLines([{ qty: 12.5, rate: 333.33, gst_rate: 18 }], "21");
  assert.equal(lines[0].taxable, 4166.63);
  assert.equal(lines[0].tax, 750);
});

test("Financial year runs April-March in IST", () => {
  assert.equal(financialYear(new Date("2026-12-04T10:00:00Z")), "2026-27");
  assert.equal(financialYear(new Date("2027-03-31T19:00:00Z")), "2027-28"); // 00:30 on 1 Apr 2027 IST
  assert.equal(financialYear(new Date("2027-03-31T10:00:00Z")), "2026-27");
});

test("Amount in words (Indian system)", () => {
  assert.equal(amountInWords(123456.5), "Rupees One Lakh Twenty Three Thousand Four Hundred Fifty Six and Fifty Paise Only");
  assert.equal(amountInWords(10000000), "Rupees One Crore Only");
  assert.equal(amountInWords(118), "Rupees One Hundred Eighteen Only");
});

test("Cashfree webhook signature", () => {
  const body = '{"type":"PAYMENT_SUCCESS_WEBHOOK"}', ts = "1733300000000", secret = "testsecret";
  const sig = createHmac("sha256", secret).update(ts + body).digest("base64");
  assert.equal(cfVerifyWebhook(body, ts, sig, secret), true);
  const dotted = createHmac("sha256", secret).update(ts + "." + body).digest("base64");
  assert.equal(cfVerifyWebhook(body, ts, dotted, secret), true);
  assert.equal(cfVerifyWebhook(body + " ", ts, sig, secret), false);
  assert.equal(cfVerifyWebhook(body, ts, sig, "other"), false);
  assert.equal(cfVerifyWebhook(body, null, sig, secret), false);
});
test("Cashfree order id is valid", () => {
  const id = cfOrderIdFor("KO-00012", 2);
  assert.match(id, /^[A-Za-z0-9_-]{3,45}$/);
});

test("PDF text sanitising", () => {
  assert.equal(pdfSafe("CO₂ 0–10 kg/cm² ₹5"), "CO2 0–10 kg/cm2 Rs.5");
});

test("Invoice PDF builds, with many lines over several pages", async () => {
  const lines = Array.from({ length: 40 }, (_, i) => ({ name: i % 7 ? "LT XLPE armoured cable, aluminium" : "Moulded case circuit breaker (MCCB) with a long description that wraps onto a second line",
    option: "3.5C x 95 sq mm", hsn: "8544", qty: 100 + i, unit: "m", rate: 512.4, gst_rate: 18, taxable: r2((100 + i) * 512.4), tax: r2((100 + i) * 512.4 * 0.18) }));
  const sub = r2(lines.reduce((a, l) => a + l.taxable, 0)), tax = r2(lines.reduce((a, l) => a + l.tax, 0));
  const party = { name: "Alpha Steel Pvt Ltd", gstin: "21AAMCK1936A1Z1", address: "Plot 12, Industrial Estate", city: "Kalinganagar", state_code: "21", pincode: "755026", contact_name: "Stores", phone: "9000000000" };
  const pdf = await invoicePdf({ number: "KIS/2026-27/0001", date: new Date(), orderNumber: "KO-00001", poNumber: "PO/123", paymentNote: "Paid online",
    billTo: party, shipTo: party, placeOfSupply: "21", lines, subtotal: sub, cgst: r2(tax / 2), sgst: r2(tax / 2), igst: 0, total: r2(sub + tax) });
  assert.ok(pdf.length > 3000);
  writeFileSync("/tmp/invoice-test.pdf", pdf);
});

test("Quotation PDF for a visitor without an account (no address, no GSTIN)", async () => {
  const party = { name: "Ravi Traders", address: "Paradip", city: "", state_code: "", pincode: "", contact_name: "Ravi", phone: "9000000000" };
  const pdf = await invoicePdf({ kind: "quote", number: "KQ-00001", date: new Date(), orderNumber: "", poNumber: "RFQ-00001", paymentNote: "",
    validUntil: "2027-01-03", delivery: "7-10 days from PO", notes: "Make: as per your specification.", billTo: party, shipTo: party, placeOfSupply: "21",
    lines: [{ name: "LED flood light", option: "200 W", hsn: "9405", qty: 10, unit: "nos", rate: 4200, gst_rate: 18, taxable: 42000, tax: 7560 }],
    subtotal: 42000, cgst: 3780, sgst: 3780, igst: 0, total: 49560 });
  assert.ok(pdf.length > 2000);
  writeFileSync("/tmp/quote-test.pdf", pdf);
});

import { pick, effective, lowest, withGst, type PRow } from "../lib/price-pick";
test("Price choice: specific beats general, account beats list", () => {
  const list = [{ o: "", b: "", p: 100, m: 120 }, { o: "4 sq mm", b: "", p: 150 }, { o: "4 sq mm", b: "B", p: 160 }];
  const mine = [{ o: "", b: "", p: 90 }];
  assert.equal(pick(list, "4 sq mm", "B")!.p, 160);
  assert.equal(pick(list, "4 sq mm", "A")!.p, 150);
  assert.equal(pick(list, "1 sq mm", "A")!.p, 100);
  assert.deepEqual(effective(undefined, list, "1 sq mm", ""), { p: 100, m: 120, mine: false });
  assert.deepEqual(effective(mine, list, "4 sq mm", "B"), { p: 90, m: 160, mine: true });
  assert.equal(effective([], [], "", ""), null);
  const lo = lowest(undefined, list, ["1 sq mm", "4 sq mm"], ["A", "B"])!;
  assert.equal(lo.e.p, 100); assert.equal(lo.varies, true);
  assert.equal(withGst(25.85 / 1.18, 18), 25.85);
});

import { splitRow } from "../lib/csv";
test("Price import rows: CSV with quotes, and Excel paste", () => {
  assert.deepEqual(splitRow('mccb,100 A 3P,"Brand, Ltd",5400,6200'), ["mccb", "100 A 3P", "Brand, Ltd", "5400", "6200"]);
  assert.deepEqual(splitRow("frls-wire\t1.5 sq mm\t\t1850"), ["frls-wire", "1.5 sq mm", "", "1850"]);
  assert.deepEqual(splitRow('a,"say ""hi""",3'), ["a", 'say "hi"', "3"]);
});

test("price pick: catalogue lines with 1,000+ catalogue numbers stay fast and exact", () => {
  const opts = Array.from({ length: 1200 }, (_, i) => `3VA${1000 + i}`);
  const rows: PRow[] = opts.filter((_, i) => i % 3).map((o, i) => ({ o, b: "Siemens", p: 5000 + i }));
  const t = Date.now();
  const lo = lowest(undefined, rows, opts, ["Siemens"]);
  assert.ok(Date.now() - t < 200, "lowest() should not scan every row for every option");
  assert.equal(lo?.e.p, 5000);
  assert.equal(lo?.varies, true);   // a third of the catalogue numbers have no price
  assert.equal(pick(rows, "3VA1001", "Siemens")?.p, 5000);
  assert.equal(pick(rows, "3VA1000", "Siemens"), null);
});

test("every admin page and admin action checks for staff itself (a page can be fetched without its layout)", async () => {
  const { readdirSync, readFileSync, statSync } = await import("node:fs");
  const walk = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = `${d}/${n}`; return statSync(p).isDirectory() ? walk(p) : [p]; });
  for (const p of walk("app/admin").filter((x) => x.endsWith("page.tsx"))) {
    const s = readFileSync(p, "utf8");
    const body = s.slice(s.indexOf("export default async function"));
    const check = body.indexOf("await requireStaff()"), data = body.search(/adminClient\(|gridData\(/);
    assert.ok(check > 0 && (data < 0 || check < data), `${p}: requireStaff() must come before any data is read`);
  }
  const actions = readFileSync("app/actions/admin.ts", "utf8").split("export async function ").slice(1);
  for (const a of actions) {
    const check = a.indexOf("requireStaff()"), data = a.search(/adminClient\(/);
    assert.ok(check > 0 && (data < 0 || check < data), `action ${a.slice(0, a.indexOf("("))}: requireStaff() must come first`);
  }
});

test("search: trade words, plurals and the any-brand product first", async () => {
  const { searchProducts } = await import("../lib/search");
  const P = (id: string, name: string, extra: Partial<Product> = {}) => ({ id, name, short: "", unit: "nos", options: [], brands: [], specs: [], category_id: "c", subcategory_id: "s", ...extra }) as unknown as Product;
  const ps = [P("bms-cable", "BMS cable", { options: ["4 sq mm"] }), P("frls-wire", "FR / FRLS house wire", { options: ["4 sq mm, FR, 90 m coil"] }),
    P("rccb", "Residual current circuit breaker (RCCB)"), P("abb-rccb", "ABB RCCBs and RCBOs", { brands: ["ABB"] }), P("olr", "Thermal overload relay")];
  assert.deepEqual(searchProducts(ps, "4 sq mm wire").map((p) => p.id).slice(0, 1), ["frls-wire"]);
  assert.deepEqual(searchProducts(ps, "elcb").map((p) => p.id), ["rccb", "abb-rccb"]);
  assert.deepEqual(searchProducts(ps, "olr").map((p) => p.id), ["olr"]);
  assert.deepEqual(searchProducts(ps, "rccbs").map((p) => p.id), ["rccb", "abb-rccb"]);
});

test("Keshava item IDs: 16 characters, unique across the catalogue, same in TypeScript and Python", async () => {
  const { itemId, ITEM_ID_RE } = await import("../lib/item-id");
  const { execFileSync } = await import("node:child_process");
  const cat = (await import("../data/catalog-backup.json", { with: { type: "json" } })).default as unknown as { products: { id: string; category_id: string; options: string[]; brands?: string[] }[] };
  const seen = new Map<string, string>(), sample: string[][] = [];
  for (const p of cat.products) for (const o of p.options.length ? p.options : [""]) for (const b of p.brands?.length ? p.brands : [""]) {
    const id = itemId(p.id, o, b, p.category_id), key = `${p.id}|${o}|${b}`;
    assert.equal(id.length, 16, id); assert.match(id, ITEM_ID_RE);
    assert.ok(!seen.has(id), `${id} is given to both ${seen.get(id)} and ${key}`);
    seen.set(id, key);
    if (sample.length < 400 && seen.size % 50 === 1) sample.push([p.id, o, b, p.category_id]);
  }
  assert.ok(seen.size > 20000);
  const py = execFileSync("python3", ["-I", "scripts/item_id.py"], { input: sample.map((r) => r.join("\t")).join("\n") + "\n", encoding: "utf8" }).trim().split("\n");
  assert.deepEqual(py, sample.map(([p, o, b, c]) => itemId(p, o, b, c)));
  assert.equal(itemId("abb-mcb", "1SFA611605R1100", "ABB", "circuit-protection").slice(0, 9), "KIS-ABCP-");
});

test("quick filters for long lists of catalogue numbers", async () => {
  const { facetsFor, filterOptions, groupBySection } = await import("../lib/option-facets");
  const motors = Array.from({ length: 24 }, (_, i) => `M2BA${i} · IE${2 + (i % 3)}`);
  const info = Object.fromEntries(motors.map((o, i) => [o, { d: `${["Two", "Four", "Six"][Math.floor(i / 8)]} Pole ${[3000, 1500, 1000][Math.floor(i / 8)]} Rpm - ${(i % 4) + 1}.10 kW / 1.50 HP`, g: i % 2 ? "TEFC motors" : "TEFC motors, aluminium winding" }]));
  const f = facetsFor(motors, info);
  assert.deepEqual(f.map((x) => x.label), ["Range", "Efficiency", "Poles / speed", "Power"]);
  assert.deepEqual(f.find((x) => x.key === "speed")!.values, ["2 pole · 3000 rpm", "4 pole · 1500 rpm", "6 pole · 1000 rpm"]);
  assert.deepEqual(f.find((x) => x.key === "kw")!.values, ["1.1 kW", "2.1 kW", "3.1 kW", "4.1 kW"]);
  const ie3 = filterOptions(motors, f, { ie: "IE3", kw: "2.1 kW" });
  assert.ok(ie3.length > 0 && ie3.every((o) => o.endsWith("IE3") && info[o].d.includes("2.10 kW")));
  assert.deepEqual(groupBySection(motors.slice(0, 4), info).map((g) => g.name), ["TEFC motors, aluminium winding", "TEFC motors"]);
  // a filter that only repeats the sections is left out
  const same = Object.fromEntries(motors.map((o, i) => [o, { ...info[o], g: `TEFC motors (IE${2 + (i % 3)})` }]));
  assert.ok(!facetsFor(motors, same).some((x) => x.key === "ie"));
  // cables: cores and size from the size names; short lists get no filters
  const cables = ["2C", "3C", "4C"].flatMap((c) => ["1.5", "2.5", "4", "6", "10", "16"].map((s) => `${c} x ${s} sq mm`));
  assert.deepEqual(facetsFor(cables).map((x) => x.label), ["Cores / pairs", "Size"]);
  assert.deepEqual(facetsFor(cables.slice(0, 10)), []);
});

test("payment errors are explained in plain words", async () => {
  const { CfError, cfReason } = await import("../lib/cashfree");
  delete process.env.CASHFREE_ENV;
  assert.match(cfReason(new CfError(401, "authentication Failed")), /test keys/);
  assert.match(cfReason(new CfError(400, "order_meta.notify_url : url should be https")), /notify_url/);
  process.env.CASHFREE_ENV = "production";
  assert.doesNotMatch(cfReason(new CfError(400, "order_meta.notify_url : url should be https")), /notify_url/);
  delete process.env.CASHFREE_ENV;
});

test("Cashfree gets no notify_url from a computer (http), and gets one from the live https site", async () => {
  const { cfCreateOrder } = await import("../lib/cashfree");
  const sent: Record<string, unknown>[] = [], real = globalThis.fetch;
  process.env.CASHFREE_CLIENT_ID = "TEST123"; process.env.CASHFREE_CLIENT_SECRET = "cfsk_test";
  globalThis.fetch = (async (_u: unknown, init: RequestInit) => { sent.push(JSON.parse(String(init.body))); return new Response(JSON.stringify({ order_id: "x", payment_session_id: "s" })); }) as typeof fetch;
  try {
    const base = { orderId: "KO-1", amount: 10, customerId: "c", phone: "9999999999" };
    await cfCreateOrder({ ...base, returnUrl: "http://localhost:3000/pay/1/return", notifyUrl: "http://localhost:3000/api/cashfree/webhook" });
    await cfCreateOrder({ ...base, returnUrl: "https://shop.keshavapower.in/pay/1/return", notifyUrl: "https://shop.keshavapower.in/api/cashfree/webhook" });
  } finally { globalThis.fetch = real; delete process.env.CASHFREE_CLIENT_ID; delete process.env.CASHFREE_CLIENT_SECRET; }
  assert.deepEqual(sent[0].order_meta, { return_url: "http://localhost:3000/pay/1/return" });
  assert.equal((sent[1].order_meta as { notify_url: string }).notify_url, "https://shop.keshavapower.in/api/cashfree/webhook");
});
