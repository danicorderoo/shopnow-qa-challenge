// UI evidence for BUG-03, 06, 07, 08 (charged total), 09, 10, 11, 12, plus checks of claims made in BUGS.md / ANALYSIS.md.
// Every block starts from fresh data and an empty cart.
// Usage (with `npm run dev` running): node evidence/capture-ui.mjs
import { chromium } from "@playwright/test";

const B = "http://localhost:4321";
const browser = await chromium.launch();
const ship = { name: "Ana Garcia", address: "1234 Corrientes Ave" };
const card = { number: "4242424242424242" };

async function fresh() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: "en-US", timezoneId: "America/Argentina/Buenos_Aires" });
  const page = await context.newPage();
  await page.request.post(`${B}/api/test/reset`);
  return { context, page };
}
async function login(page, email = "ana@shopnow.test", password = "Ana12345") {
  await page.goto(`${B}/login`);
  await page.getByTestId("login-email").fill(email);
  await page.getByTestId("login-password").fill(password);
  await page.getByTestId("login-submit").click();
  await page.getByTestId("logout").waitFor();
}
async function addFromDetail(page, id, qty) {
  await page.goto(`${B}/product/${id}`);
  await page.getByTestId("quantity-select").selectOption(String(qty));
  await page.getByTestId("add-to-cart").click();
  await page.getByTestId("detail-message").waitFor();
}

// BUG-03
{
  const { context, page } = await fresh();
  await login(page);
  await page.goto(`${B}/orders/3`);
  await page.getByTestId("order-shipping").waitFor();
  console.log("BUG-03 Ana opens /orders/3 ->", await page.getByTestId("order-shipping").textContent());
  await page.screenshot({ path: "evidence/BUG-03-other-user-order.png" });
  await context.close();
}

// BUG-06
{
  const { context, page } = await fresh();
  await addFromDetail(page, 3, 2);
  await page.goto(`${B}/cart`);
  await page.getByTestId("coupon-input").fill("flock10");
  await page.getByTestId("coupon-apply").click();
  await page.getByTestId("coupon-applied").waitFor();
  console.log("BUG-06", await page.getByTestId("coupon-applied").textContent(), "| discount", await page.getByTestId("cart-discount").textContent(), "| total", await page.getByTestId("cart-total").textContent());
  await page.screenshot({ path: "evidence/BUG-06-lowercase-coupon.png" });
  await context.close();
}

// BUG-07
{
  const { context, page } = await fresh();
  await page.goto(`${B}/`);
  await page.getByTestId("quick-add-1").click();
  const before = await page.getByTestId("nav-cart").textContent();
  await page.reload();
  await page.getByTestId("nav-cart").waitFor();
  console.log("BUG-07 before reload", before, "| after reload", await page.getByTestId("nav-cart").textContent(), "| localStorage", await page.evaluate(() => localStorage.getItem("shopnow.cart")));
  await page.goto(`${B}/cart`);
  await page.screenshot({ path: "evidence/BUG-07-cart-empty-after-reload.png" });
  await context.close();
}

// BUG-08: is the double-discounted total really charged?
{
  const { context, page } = await fresh();
  await login(page);
  await addFromDetail(page, 3, 2);
  await page.goto(`${B}/cart`);
  await page.getByTestId("coupon-input").fill("FLOCK10");
  await page.getByTestId("coupon-apply").click();
  await page.getByTestId("coupon-applied").waitFor();
  await page.reload();
  await page.getByTestId("coupon-input").fill("BIENVENIDA15");
  await page.getByTestId("coupon-apply").click();
  await page.locator("[data-testid=coupon-applied]").nth(1).waitFor();
  await page.getByTestId("go-to-checkout").click();
  await page.getByTestId("shipping-name").fill(ship.name);
  await page.getByTestId("shipping-address").fill(ship.address);
  await page.getByTestId("card-number").fill(card.number);
  await page.getByTestId("pay-button").click();
  await page.getByTestId("order-success").waitFor({ timeout: 10_000 });
  const pays = await (await page.request.get(`${B}/api/payments`)).json();
  console.log("BUG-08 order total", await page.getByTestId("order-total").textContent(), "| discount", await page.getByTestId("order-discount").textContent(), "| payment", pays[0].amount, pays[0].status);
  await page.screenshot({ path: "evidence/BUG-08-order-charged-two-coupons.png" });
  await context.close();
}

// BUG-09
{
  const { context, page } = await fresh();
  await addFromDetail(page, 8, 2);
  await addFromDetail(page, 8, 2);
  await page.goto(`${B}/`);
  for (let i = 0; i < 4; i++) await page.getByTestId("quick-add-2").click();
  await page.getByTestId("nav-cart").click();
  await page.getByTestId("cart-qty-8").waitFor();
  console.log("BUG-09 chair qty", await page.getByTestId("cart-qty-8").inputValue(), "(stock 2) | headphones qty", await page.getByTestId("cart-qty-2").inputValue(), "(stock 3)");
  await page.screenshot({ path: "evidence/BUG-09-cart-over-stock.png" });
  await context.close();
}

// BUG-10 + other prices quoted in BUGS.md
{
  const { context, page } = await fresh();
  await addFromDetail(page, 1, 3);
  await page.goto(`${B}/cart`);
  console.log("BUG-10 3 x $8.35 line", await page.getByTestId("cart-line-total-1").textContent(), "| total", await page.getByTestId("cart-total").textContent());
  await page.screenshot({ path: "evidence/BUG-10-rounding.png" });
  await login(page);
  for (const [id, qty] of [[1, 3], [1, 6], [4, 3]]) {
    await page.request.post(`${B}/api/test/reset`);
    const r = await page.request.post(`${B}/api/checkout`, { data: { items: [{ productId: id, quantity: qty }], coupons: [], shipping: ship, card } });
    const o = await r.json();
    console.log(`BUG-10 API checkout product ${id} x ${qty} -> ${r.status()} total ${o.total}`);
  }
  await context.close();
}

// BUG-11
{
  const { context, page } = await fresh();
  await login(page);
  await page.goto(`${B}/orders`);
  await page.getByTestId("order-row-2").waitFor();
  console.log("BUG-11 list row #2:", await page.getByTestId("order-row-2").textContent());
  await page.goto(`${B}/orders/2`);
  await page.getByTestId("order-date").waitFor();
  console.log("BUG-11 detail #2:", await page.getByTestId("order-date").textContent(), "(createdAt 2026-10-15T02:30:00Z)");
  await page.screenshot({ path: "evidence/BUG-11-order-date.png" });
  await context.close();
}

// BUG-12 + characters quoted in assumption A8
{
  const { context, page } = await fresh();
  await login(page);
  await addFromDetail(page, 1, 1);
  await page.goto(`${B}/checkout`);
  await page.getByTestId("shipping-name").fill("Ana García Peña");
  await page.getByTestId("shipping-address").fill("Av. Córdoba 1234, 3º B");
  await page.getByTestId("card-number").fill(card.number);
  await page.getByTestId("pay-button").click();
  await page.getByTestId("checkout-error").waitFor();
  console.log("BUG-12 UI:", await page.getByTestId("checkout-error").textContent());
  await page.screenshot({ path: "evidence/BUG-12-accents-rejected.png" });
  for (const [name, address] of [["Ana García", ship.address], ["Ana Peña", ship.address], ["Ana Müller", ship.address], ["Ana O'Neill", ship.address], [ship.name, "Corrientes 1234, 3º B"], [ship.name, "Av. Cordoba 1234"]]) {
    const r = await page.request.post(`${B}/api/checkout`, { data: { items: [{ productId: 1, quantity: 1 }], coupons: [], shipping: { name, address }, card } });
    console.log(`BUG-12 API name=${JSON.stringify(name)} address=${JSON.stringify(address)} -> ${r.status()}`);
  }
  await context.close();
}

// ANALYSIS.md A11 / question 4: max quantity on the detail page
{
  const { context, page } = await fresh();
  for (const id of [3, 2]) {
    await page.goto(`${B}/product/${id}`);
    await page.getByTestId("quantity-select").waitFor();
    const opts = await page.getByTestId("quantity-select").locator("option").allTextContents();
    console.log(`A11 (question 4) product ${id} ${await page.getByTestId("product-stock").textContent()} -> options ${opts[0]}..${opts[opts.length - 1]}`);
  }
  await context.close();
}

const { context, page } = await fresh();
await context.close();
await browser.close();
