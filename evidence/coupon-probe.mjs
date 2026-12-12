// Coupon edge cases: invalid / empty / repeated / wrong-type codes in /coupons/validate vs /checkout,
// and what the discount is applied to (100% and over).
// Usage (with `npm run dev` running): node evidence/coupon-probe.mjs
import { chromium } from "@playwright/test";
const B = "http://localhost:4321/api";
const j = async (method, path, body, cookie) => {
  const r = await fetch(B + path, { method, headers: { "Content-Type": "application/json", ...(cookie ? { cookie } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text();
  let d; try { d = JSON.parse(t); } catch { d = t; }
  return { status: r.status, d };
};
await j("POST", "/test/reset");
const login = await fetch(B + "/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "ana@shopnow.test", password: "Ana12345" }) });
const ana = login.headers.get("set-cookie").split(";")[0];
const base = { items: [{ productId: 3, quantity: 2 }], shipping: { name: "Ana Garcia", address: "1234 Corrientes Ave" }, card: { number: "4242424242424242" } }; // subtotal $28.70
const fmt = (r) => r.status + " " + (r.d?.error ? `"${r.d.error}"` : JSON.stringify(r.d?.subtotal !== undefined ? { subtotal: r.d.subtotal, discount: r.d.discount, total: r.d.total, coupons: r.d.coupons } : r.d));

console.log("## POST /coupons/validate");
for (const code of ["NOPE", "", "   ", " FLOCK10 ", "flock10", " flock10 ", "FLOCK 10", "FLOCK10X", "x".repeat(5000)]) {
  console.log(JSON.stringify(code.length > 30 ? `x×${code.length}` : code).padEnd(14), fmt(await j("POST", "/coupons/validate", { code })));
}
for (const [label, body] of [["{}", {}], ["code:null", { code: null }], ["code:10", { code: 10 }], ['code:["FLOCK10"]', { code: ["FLOCK10"] }]]) {
  console.log(label.padEnd(14), fmt(await j("POST", "/coupons/validate", body)));
}

console.log("\n## POST /checkout (cart $28.70), coupons =");
const cases = [
  ["[]", []],
  ['["NOPE"]', ["NOPE"]],
  ['[""]', [""]],
  ['["   "]', ["   "]],
  ['["flock10"]', ["flock10"]],
  ['["FLOCK10","FLOCK10"]', ["FLOCK10", "FLOCK10"]],
  ['"FLOCK10" (string)', "FLOCK10"],
  ["null", null],
  ['["FLOCK10","NOPE"]', ["FLOCK10", "NOPE"]],
  ["10 × FLOCK10 (100%)", Array(10).fill("FLOCK10")],
  ["7 × BIENVENIDA15 (105%)", Array(7).fill("BIENVENIDA15")],
];
for (const [label, coupons] of cases) {
  await j("POST", "/test/reset");
  const before = (await j("GET", "/payments", undefined, ana)).d.length;
  const r = await j("POST", "/checkout", { ...base, coupons }, ana);
  const pays = (await j("GET", "/payments", undefined, ana)).d;
  const newPay = pays.length > before ? ` | new payment ${pays[0].amount} ${pays[0].status}` : " | no payment";
  console.log(label.padEnd(26), fmt(r) + newPay);
}

console.log("\n## UI: invalid / empty / lowercase-with-spaces codes in the cart");
await j("POST", "/test/reset");
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto("http://localhost:4321/product/3");
await page.getByTestId("quantity-select").selectOption("2");
await page.getByTestId("add-to-cart").click();
await page.goto("http://localhost:4321/cart");
for (const code of ["NOPE", "   "]) {
  await page.getByTestId("coupon-input").fill(code);
  const disabled = await page.getByTestId("coupon-apply").isDisabled();
  if (!disabled) {
    await page.getByTestId("coupon-apply").click();
    await page.getByTestId("coupon-error").waitFor();
  }
  console.log(JSON.stringify(code).padEnd(8), disabled ? "Apply disabled" : `error: ${await page.getByTestId("coupon-error").textContent()}`, "| total", await page.getByTestId("cart-total").textContent());
}
await page.getByTestId("coupon-input").fill("FLOCK10");
await page.getByTestId("coupon-apply").click();
await page.getByTestId("coupon-applied").waitFor();
await page.getByTestId("coupon-input").fill("FLOCK10");
await page.getByTestId("coupon-apply").click();
await page.getByTestId("coupon-error").waitFor();
console.log("FLOCK10 twice   error:", await page.getByTestId("coupon-error").textContent(), "| applied", await page.getByTestId("coupon-applied").count(), "| total", await page.getByTestId("cart-total").textContent());
await browser.close();
await j("POST", "/test/reset");
