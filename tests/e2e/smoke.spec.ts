import { test, expect } from "@playwright/test";

// The pages a visitor uses most. They must load without errors, with or without the database.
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
  await page.goto("/switchgear");
  const cards = page.locator("article.pc");
  await expect(cards.first()).toBeVisible();
  const all = await cards.count();
  await page.locator(".filters .opts a", { hasText: "MCCBs & ACBs" }).click();
  await expect(page).toHaveURL(/sub=mccb-acb/);
  expect(await cards.count()).toBeLessThan(all);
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
  await expect(page.getByRole("heading", { name: "Open an account" })).toBeVisible();
  await page.goto("/account");
  await expect(page).toHaveURL(/\/login/);
});

test("security headers are sent", async ({ request }) => {
  const r = await request.get("/");
  expect(r.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(r.headers()["x-content-type-options"]).toBe("nosniff");
});
