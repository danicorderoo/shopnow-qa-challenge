import { test, expect, type Page } from "@playwright/test";
import { login, resetData, USERS } from "./helpers";

const SHIPPING = { name: "Ana Garcia", address: "1234 Corrientes Ave" };
const CARD = { number: "4242424242424242" };

test.beforeEach(async ({ request }) => {
  await resetData(request);
});

async function addFromDetail(page: Page, productId: number, quantity: number) {
  await page.goto(`/product/${productId}`);
  await page.getByTestId("quantity-select").selectOption(String(quantity));
  await page.getByTestId("add-to-cart").click();
  await expect(page.getByTestId("detail-message")).toBeVisible();
}

async function fillCheckout(page: Page) {
  await page.getByTestId("shipping-name").fill(SHIPPING.name);
  await page.getByTestId("shipping-address").fill(SHIPPING.address);
  await page.getByTestId("card-number").fill(CARD.number);
}

test("[BUG-01] an approved payment over $100 shows the order instead of a payment error", async ({ page }) => {
  await login(page);
  const before = (await (await page.request.get("/api/payments")).json()).length;
  await addFromDetail(page, 8, 1); // Ergonomic chair, $129.00
  await page.goto("/checkout");
  await fillCheckout(page);
  await page.getByTestId("pay-button").click();

  // The processor approves the card (it doesn't end in 0000), so the user must see the order,
  // not "We couldn't process your payment".
  const outcome = page.getByTestId("order-success").or(page.getByTestId("checkout-error"));
  await expect(outcome).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId("checkout-error")).toHaveCount(0);
  await expect(page.getByTestId("order-success")).toBeVisible();
  // Exactly one charge for one purchase.
  const after = (await (await page.request.get("/api/payments")).json()).length;
  expect(after).toBe(before + 1);
});

test("[BUG-02] checkout rejects zero, negative and decimal quantities", async ({ page }) => {
  await login(page);
  for (const quantity of [0, -2, 1.5]) {
    const res = await page.request.post("/api/checkout", {
      data: { items: [{ productId: 1, quantity: 1 }, { productId: 3, quantity }], coupons: [], shipping: SHIPPING, card: CARD },
    });
    expect(res.status(), `quantity ${quantity}`).toBe(400);
  }
  const tshirt = await (await page.request.get("/api/products/3")).json();
  expect(tshirt.stock).toBe(40);
});

test("[BUG-03] a user cannot see another user's order", async ({ page }) => {
  await login(page, USERS.ana);
  // Order 3 belongs to Bruno.
  const res = await page.request.get("/api/orders/3");
  expect([403, 404]).toContain(res.status());

  await page.goto("/orders/3");
  await expect(page.getByTestId("order-error")).toBeVisible();
  await expect(page.getByTestId("order-shipping")).toHaveCount(0);
});

test("[BUG-04] checkout applies at most one coupon per purchase", async ({ page }) => {
  await login(page);
  const res = await page.request.post("/api/checkout", {
    data: { items: [{ productId: 3, quantity: 2 }], coupons: ["FLOCK10", "FLOCK10", "BIENVENIDA15"], shipping: SHIPPING, card: CARD },
  });
  if (res.status() === 201) {
    const order = await res.json();
    expect(order.coupons).toHaveLength(1);
    expect(order.discount).toBeLessThanOrEqual(4.31); // 15% of $28.70, the best single coupon
  } else {
    expect(res.status()).toBe(400);
  }
});

test("[BUG-05] checkout does not sell more units than the available stock", async ({ page }) => {
  await login(page);
  // Ergonomic chair has stock 2.
  const res = await page.request.post("/api/checkout", {
    data: { items: [{ productId: 8, quantity: 5 }], coupons: [], shipping: SHIPPING, card: CARD },
  });
  expect(res.status()).toBe(409);
  const chair = await (await page.request.get("/api/products/8")).json();
  expect(chair.stock).toBe(2);
});

test("[BUG-05] the same product split across several lines cannot exceed the stock", async ({ page }) => {
  await login(page);
  // Each line (2) is within the chair's stock of 2, but together they ask for 4.
  const res = await page.request.post("/api/checkout", {
    data: { items: [{ productId: 8, quantity: 2 }, { productId: 8, quantity: 2 }], coupons: [], shipping: SHIPPING, card: CARD },
  });
  expect(res.status()).toBe(409);
  const chair = await (await page.request.get("/api/products/8")).json();
  expect(chair.stock).toBe(2);
});

test("[BUG-05] once a product reaches stock 0, the next order is rejected", async ({ page }) => {
  await login(page);
  const buyOne = () =>
    page.request.post("/api/checkout", {
      data: { items: [{ productId: 8, quantity: 1 }], coupons: [], shipping: SHIPPING, card: CARD },
    });
  expect((await buyOne()).status()).toBe(201);
  expect((await buyOne()).status()).toBe(201);
  expect((await (await page.request.get("/api/products/8")).json()).stock).toBe(0);

  expect((await buyOne()).status()).toBe(409);
  expect((await (await page.request.get("/api/products/8")).json()).stock).toBe(0);
});

test("[BUG-12] checkout accepts names and addresses with Spanish characters", async ({ page }) => {
  await login(page);
  await addFromDetail(page, 1, 1);
  await page.goto("/checkout");
  await page.getByTestId("shipping-name").fill("Ana García Peña");
  await page.getByTestId("shipping-address").fill("Av. Córdoba 1234, 3º B");
  await page.getByTestId("card-number").fill(CARD.number);
  await page.getByTestId("pay-button").click();
  await expect(page.getByTestId("order-success")).toBeVisible({ timeout: 8_000 });
});
