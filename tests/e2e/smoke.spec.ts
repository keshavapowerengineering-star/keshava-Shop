import { test, expect } from "@playwright/test";

// The pages a visitor uses most. They must load without errors, with or without the database.
// With a database the shop hides products that have no price; without one (no prices) it shows them all.
const withDb = !!process.env.NEXT_PUBLIC_SUPABASE_URL;

test.beforeEach(async ({ page }) => {
  page.on("pageerror", (e) => { throw e; });
});

test("home page shows categories and the search box", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Explore Categories" })).toBeVisible();
  await expect(page.locator(".tiles .tile").first()).toBeVisible();
  await expect(page.getByPlaceholder("Enter product name or code")).toBeVisible();
});

test("category page lists products and filters by sub-category", async ({ page }) => {
  await page.goto("/circuit-protection");
  const cards = page.locator("article.pc");
  await expect(cards.first()).toBeVisible();
  const all = await cards.count();
  await page.locator(".filters .opts a", { hasText: "MCCBs & accessories" }).click();
  await expect(page).toHaveURL(/sub=mccb/);
  expect(await cards.count()).toBeLessThan(all);
  await expect(cards.first()).toContainText(withDb ? "MCCB" : "Moulded case circuit breaker");
  if (withDb) await expect(page.locator("article.pc", { hasText: "Moulded case circuit breaker (MCCB)" })).toHaveCount(0);   // no price: hidden
});

test("products without a price are hidden", async ({ page }) => {
  test.skip(!withDb, "needs the price lists in a database");
  expect((await page.goto("/p/mcb"))?.status()).toBe(404);          // any-brand MCB: no price list entry
  await page.goto("/search?q=helmet");
  await expect(page.locator("article.pc")).toHaveCount(0);
  expect((await page.goto("/p/abb-mcb"))?.status()).toBe(200);      // brand line with prices
});

test("old category addresses redirect to the new structure", async ({ page }) => {
  await page.goto("/switchgear?sub=mccb-acb");
  await expect(page).toHaveURL(/\/circuit-protection\?sub=mccb$/);
  await page.goto("/switchgear?sub=starters");
  await expect(page).toHaveURL(/\/motor-control\?sub=starters$/);
  await page.goto("/switchgear");
  await expect(page).toHaveURL(/\/circuit-protection$/);
  await page.goto("/cables?sub=wires");
  await expect(page).toHaveURL(/\/cables\?sub=house-wires$/);
});

test("search understands trade words and offers matching sub-categories", async ({ page }) => {
  await page.goto("/search?q=elcb");
  await expect(page.locator("article.pc h3 a").first()).toContainText(/RCCB|residual/i);
  await page.goto("/search?q=surge protection");
  await expect(page.locator(".subhits .chip", { hasText: "Surge protection" })).toBeVisible();
});

test("search finds a product by a brand catalogue number and opens it filtered", async ({ page }) => {
  await page.goto("/search?q=3VA2116");
  const link = page.locator("article.pc h3 a").first();
  await expect(link).toHaveText(/3VA/);
  await link.click();
  await expect(page).toHaveURL(/\/p\/siemens-3va-mccb\?find=3VA2116/);
  await expect(page.locator("h1")).toContainText("Siemens SENTRON 3VA MCCBs");
});

test("product page: choose a size, add to the quote list", async ({ page }) => {
  await page.goto("/p/frls-wire");
  await expect(page.locator("h1")).toContainText("house wire");
  await page.getByRole("button", { name: "Finolex" }).click();
  await page.getByRole("button", { name: /Add to Quote/ }).first().click();
  await expect(page.locator(".pp-msg")).toContainText("quote list");
  await page.goto("/quote");
  await expect(page.locator("ul.rq li").first()).toContainText("Finolex");
});

test("sign-up and login pages render; account pages ask to log in", async ({ page }) => {
  await page.goto("/signup");
  await expect(page.getByRole("heading", { name: "Open a business account" })).toBeVisible();
  await page.goto("/account");
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await page.fill("#pw", "secret123");
  await page.getByRole("button", { name: "Show" }).click();
  await expect(page.locator("#pw")).toHaveAttribute("type", "text");
});

test("security headers are sent", async ({ request }) => {
  const r = await request.get("/");
  expect(r.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(r.headers()["x-content-type-options"]).toBe("nosniff");
});

test("visitors can add to the cart without logging in, and log in at checkout", async ({ page }) => {
  test.skip(!withDb, "needs prices");
  await page.goto("/p/siemens-3va-mccb");
  await expect(page.locator(".buybox .price")).toContainText("₹");
  await page.getByRole("button", { name: /Add to Cart/ }).click();
  await expect(page.locator(".pp-msg")).toContainText("to your cart");
  await expect(page.locator(".hicons a", { hasText: "Cart" }).locator(".cnt")).toHaveText("1");
  await page.goto("/cart");
  await expect(page.locator(".cart-line")).toHaveCount(1);
  await expect(page.locator(".cart-line .cl-rate")).toContainText("₹");
  await page.getByRole("button", { name: "More" }).click();
  await expect(page.locator(".cart-line input")).toHaveValue("2");
  await expect(page.getByRole("link", { name: "Log in to check out" }).first()).toHaveAttribute("href", "/login?next=%2Fcart");
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("heading", { name: "Your cart is empty" })).toBeVisible();
});
