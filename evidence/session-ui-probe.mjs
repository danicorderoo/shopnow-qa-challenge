// UI check: what the checkout shows when the session is lost mid-flow (cookie cleared, like an expired session).
// Usage (with `npm run dev` running): node evidence/session-ui-probe.mjs
import { chromium } from "@playwright/test";
const B = "http://localhost:4321";
const browser = await chromium.launch();
const context = await browser.newContext();
const page = await context.newPage();
await page.request.post(B + "/api/test/reset");
await page.goto(B + "/login");
await page.getByTestId("login-email").fill("ana@shopnow.test");
await page.getByTestId("login-password").fill("Ana12345");
await page.getByTestId("login-submit").click();
await page.getByTestId("logout").waitFor();
await page.goto(B + "/product/1");
await page.getByTestId("add-to-cart").click();
await page.goto(B + "/checkout");
await page.getByTestId("shipping-name").fill("Ana Garcia");
await page.getByTestId("shipping-address").fill("1234 Corrientes Ave");
await page.getByTestId("card-number").fill("4242424242424242");
await context.clearCookies();
await page.getByTestId("pay-button").click();
await page.getByTestId("checkout-error").waitFor();
console.log("checkout error:", await page.getByTestId("checkout-error").textContent());
console.log("header still shows:", await page.getByTestId("logout").textContent().catch(() => "(no logout button)"));
console.log("cart:", await page.getByTestId("nav-cart").textContent(), "| url:", page.url());
await page.screenshot({ path: "evidence/session-lost-at-checkout.png" });
await page.request.post(B + "/api/test/reset");
await browser.close();
