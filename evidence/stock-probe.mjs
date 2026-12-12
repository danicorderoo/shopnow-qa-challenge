// Stock edge cases: the same productId repeated in `items`, and consecutive orders down to exactly stock 0.
// Usage (with `npm run dev` running): node evidence/stock-probe.mjs
import { chromium } from "@playwright/test";
const B = "http://localhost:4321";
const browser = await chromium.launch();
const page = await browser.newPage();
const rq = page.request;
const ship = { name: "Ana Garcia", address: "1234 Corrientes Ave" };
const card = { number: "4242424242424242" };
const stock = async (id) => (await (await rq.get(`${B}/api/products/${id}`)).json()).stock;
const checkout = async (items) => {
  const r = await rq.post(`${B}/api/checkout`, { data: { items, coupons: [], shipping: ship, card } });
  const d = await r.json();
  return { status: r.status(), id: d.id, total: d.total, lines: d.items?.map((i) => `${i.productId}×${i.quantity}`).join(" + "), error: d.error };
};
const login = async () => {
  await rq.post(`${B}/api/test/reset`);
  await rq.post(`${B}/api/login`, { data: { email: "ana@shopnow.test", password: "Ana12345" } });
};

console.log("## Same productId on several lines (Ergonomic chair, id 8, stock 2, $129)");
for (const items of [
  [{ productId: 8, quantity: 1 }, { productId: 8, quantity: 1 }],
  [{ productId: 8, quantity: 2 }, { productId: 8, quantity: 2 }],
  [{ productId: 8, quantity: 1 }, { productId: 8, quantity: 1 }, { productId: 8, quantity: 1 }],
  [{ productId: 8, quantity: 3 }, { productId: 8, quantity: -1 }],
]) {
  await login();
  const r = await checkout(items);
  console.log(JSON.stringify(items.map((i) => i.quantity)).padEnd(10), "->", r.status, r.error ?? `order #${r.id} lines ${r.lines} total ${r.total}`, "| stock after", await stock(8));
}

console.log("\n## Consecutive orders down to stock 0 (chair, stock 2)");
await login();
for (let n = 1; n <= 3; n++) {
  const r = await checkout([{ productId: 8, quantity: 1 }]);
  console.log(`order ${n} (1 unit)`.padEnd(18), "->", r.status, r.error ?? `#${r.id} $${r.total}`, "| stock after", await stock(8));
  if (n === 2) {
    // UI at exactly stock 0
    await page.goto(`${B}/product/8`);
    await page.getByTestId("product-stock").waitFor();
    console.log("   detail page:", await page.getByTestId("product-stock").textContent(), "| add-to-cart visible:", await page.getByTestId("add-to-cart").isVisible());
    await page.goto(`${B}/`);
    await page.getByTestId("quick-add-8").waitFor();
    console.log("   catalog button:", await page.getByTestId("quick-add-8").textContent(), "| disabled:", await page.getByTestId("quick-add-8").isDisabled());
  }
}

console.log("\n## Chair already in the cart, then stock reaches 0 (another purchase), then pay from the UI");
await login();
await page.goto(`${B}/login`);
await page.getByTestId("login-email").fill("bruno@shopnow.test");
await page.getByTestId("login-password").fill("Bruno12345");
await page.getByTestId("login-submit").click();
await page.getByTestId("logout").waitFor();
await page.evaluate(() => localStorage.clear());
await page.goto(`${B}/product/8`);
await page.getByTestId("quantity-select").selectOption("2");
await page.getByTestId("add-to-cart").click();
// Ana buys the 2 chairs through her own session (separate request context).
const anaCtx = await (await import("@playwright/test")).request.newContext({ baseURL: B });
await anaCtx.post("/api/login", { data: { email: "ana@shopnow.test", password: "Ana12345" } });
const ana = await anaCtx.post("/api/checkout", { data: { items: [{ productId: 8, quantity: 2 }], coupons: [], shipping: ship, card } });
console.log("Ana buys 2 chairs ->", ana.status(), "| stock", await stock(8));
await page.goto(`${B}/cart`);
console.log("Bruno's cart still shows qty", await page.getByTestId("cart-qty-8").inputValue(), "| total", await page.getByTestId("cart-total").textContent());
await page.goto(`${B}/checkout`);
await page.getByTestId("shipping-name").fill("Bruno Diaz");
await page.getByTestId("shipping-address").fill("742 Evergreen St");
await page.getByTestId("card-number").fill("4242424242424242");
await page.getByTestId("pay-button").click();
await page.getByTestId("order-success").or(page.getByTestId("checkout-error")).waitFor({ timeout: 10_000 });
console.log("Bruno pays ->", (await page.getByTestId("checkout-error").textContent().catch(() => null)) ?? "order created", "| stock right after the UI answers", await stock(8));
// Total is $258 (> $100), so the UI gives up at 3 s while the server is still processing (BUG-01). Wait for the server.
for (let i = 0; i < 10 && (await stock(8)) === 0; i++) await new Promise((r) => setTimeout(r, 500));
console.log("stock once the server finishes:", await stock(8));
const brunoPays = await (await rq.get(`${B}/api/payments`)).json();
console.log("Bruno's latest payment:", brunoPays[0].amount, brunoPays[0].status);

console.log("\n## Order detail page with a repeated productId");
await login();
const dup = await checkout([{ productId: 1, quantity: 1 }, { productId: 1, quantity: 2 }]);
await page.goto(`${B}/login`);
await page.getByTestId("login-email").fill("ana@shopnow.test");
await page.getByTestId("login-password").fill("Ana12345");
await page.getByTestId("login-submit").click();
await page.getByTestId("logout").waitFor();
const consoleErrors = [];
page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text().slice(0, 120)));
await page.goto(`${B}/orders/${dup.id}`);
await page.getByTestId("order-total").waitFor();
console.log(`order #${dup.id} rows:`, await page.locator("table tr").allTextContents(), "| total", await page.getByTestId("order-total").textContent());
console.log("console errors:", consoleErrors.length ? consoleErrors : "none");

await anaCtx.dispose();
await rq.post(`${B}/api/test/reset`);
await browser.close();
