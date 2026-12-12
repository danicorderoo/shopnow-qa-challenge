// Manual reproduction helper: reproduces BUG-01 and BUG-08 in a real browser and saves screenshots.
// Usage (with `npm run dev` running): node evidence/capture.mjs
import { chromium } from "@playwright/test";

const BASE = "http://localhost:4321";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.request.post(`${BASE}/api/test/reset`);

// BUG-01: approved payment over $100 shown as failed, but charged.
await page.goto(`${BASE}/login`);
await page.getByTestId("login-email").fill("ana@shopnow.test");
await page.getByTestId("login-password").fill("Ana12345");
await page.getByTestId("login-submit").click();
await page.getByTestId("logout").waitFor();
await page.goto(`${BASE}/product/8`);
await page.getByTestId("add-to-cart").click();
await page.goto(`${BASE}/checkout`);
await page.getByTestId("shipping-name").fill("Ana Garcia");
await page.getByTestId("shipping-address").fill("1234 Corrientes Ave");
await page.getByTestId("card-number").fill("4242424242424242");
await page.getByTestId("pay-button").click();
await page.getByTestId("checkout-error").waitFor();
console.log("BUG-01 checkout says:", await page.getByTestId("checkout-error").textContent());
await page.screenshot({ path: "evidence/BUG-01-checkout-error.png" });
// Retry, as a real user would after "please try again".
await page.getByTestId("pay-button").click();
await page.getByTestId("checkout-error").waitFor();
await page.waitForTimeout(2000); // let the server finish the second request
await page.goto(`${BASE}/payments`);
await page.getByTestId("payment-row-1").waitFor();
const rows = await page.locator("[data-testid^=payment-row-]").allTextContents();
console.log("BUG-01 payments after 2 'failed' attempts:", rows);
await page.screenshot({ path: "evidence/BUG-01-payments-charged-twice.png" });
console.log("BUG-01 orders:", (await (await page.request.get(`${BASE}/api/orders`)).json()).map((o) => [o.id, o.total]));

// BUG-08: second coupon after reload.
await page.request.post(`${BASE}/api/test/reset`);
await page.evaluate(() => localStorage.clear());
await page.goto(`${BASE}/product/3`);
await page.getByTestId("quantity-select").selectOption("2");
await page.getByTestId("add-to-cart").click();
await page.goto(`${BASE}/cart`);
await page.getByTestId("coupon-input").fill("FLOCK10");
await page.getByTestId("coupon-apply").click();
await page.getByTestId("coupon-applied").waitFor();
await page.reload();
await page.getByTestId("coupon-input").fill("BIENVENIDA15");
await page.getByTestId("coupon-apply").click();
await page.locator("[data-testid=coupon-applied]").nth(1).waitFor();
console.log("BUG-08 applied:", await page.getByTestId("coupon-applied").allTextContents(), "total", await page.getByTestId("cart-total").textContent());
await page.screenshot({ path: "evidence/BUG-08-two-coupons.png" });

await page.request.post(`${BASE}/api/test/reset`);
await browser.close();
