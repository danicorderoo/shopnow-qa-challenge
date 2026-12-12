import { test, expect, type Page } from "@playwright/test";
import { login, resetData } from "./helpers";

test.beforeEach(async ({ request }) => {
  await resetData(request);
});

async function addFromDetail(page: Page, productId: number, quantity: number) {
  await page.goto(`/product/${productId}`);
  await page.getByTestId("quantity-select").selectOption(String(quantity));
  await page.getByTestId("add-to-cart").click();
  await expect(page.getByTestId("detail-message")).toBeVisible();
}

test("[BUG-06] a coupon typed in lowercase applies the same discount as in uppercase", async ({ page }) => {
  await addFromDetail(page, 3, 2); // Basic T-shirt 2 × $14.35 = $28.70
  await page.goto("/cart");
  await page.getByTestId("coupon-input").fill("flock10");
  await page.getByTestId("coupon-apply").click();
  await expect(page.getByTestId("coupon-applied")).toBeVisible();
  await expect(page.getByTestId("cart-discount")).toHaveText("-$2.87");
  await expect(page.getByTestId("cart-total")).toHaveText("$25.83");
});

test("[BUG-07] products added from the product list are still in the cart after reloading", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("quick-add-1").click();
  await expect(page.getByTestId("catalog-message")).toBeVisible();
  await expect(page.getByTestId("nav-cart")).toHaveText("Cart (1)");

  await page.reload();
  await expect(page.getByTestId("nav-cart")).toHaveText("Cart (1)");
  await page.goto("/cart");
  await expect(page.getByTestId("cart-line-1")).toBeVisible();
});

test("[BUG-08] a second coupon cannot be applied after reloading the cart", async ({ page }) => {
  await addFromDetail(page, 3, 2); // $28.70
  await page.goto("/cart");
  await page.getByTestId("coupon-input").fill("FLOCK10");
  await page.getByTestId("coupon-apply").click();
  await expect(page.getByTestId("coupon-applied")).toHaveCount(1);

  await page.reload();
  await page.getByTestId("coupon-input").fill("BIENVENIDA15");
  await page.getByTestId("coupon-apply").click();

  await expect(page.getByTestId("coupon-error")).toBeVisible();
  await expect(page.getByTestId("coupon-applied")).toHaveCount(1);
  await expect(page.getByTestId("cart-total")).toHaveText("$25.83");
});

test("[BUG-09] the cart never holds more units than the available stock", async ({ page }) => {
  // Ergonomic chair: stock 2. Adding 2 units twice from the detail page.
  await addFromDetail(page, 8, 2);
  await addFromDetail(page, 8, 2);
  await page.goto("/cart");
  await expect(page.getByTestId("cart-qty-8")).toHaveValue("2");

  // Bluetooth headphones: stock 3. Quick add four times from the list.
  await page.goto("/");
  for (let i = 0; i < 4; i++) await page.getByTestId("quick-add-2").click();
  await page.getByTestId("nav-cart").click();
  await expect(page.getByTestId("cart-qty-2")).toHaveValue("3");
});

test("[BUG-10] line totals are rounded to the nearest cent", async ({ page }) => {
  await addFromDetail(page, 1, 3); // Ceramic mug 3 × $8.35 = $25.05
  await page.goto("/cart");
  await expect(page.getByTestId("cart-line-total-1")).toHaveText("$25.05");
  await expect(page.getByTestId("cart-total")).toHaveText("$25.05");
});

test("[BUG-11] order dates are shown in Argentina time", async ({ page }) => {
  // Order #2 was created at 2026-10-15T02:30Z = 14 Oct 2026, 23:30 in Buenos Aires (UTC-3).
  await login(page);
  await page.goto("/orders/2");
  await expect(page.getByTestId("order-date")).toHaveText("Date: 10/14/2026 · 23:30");
  await page.goto("/orders");
  await expect(page.getByTestId("order-row-2")).toContainText("10/14/2026");
});
