// Reproduces the API bugs in BUGS.md. Usage (with `npm run dev` running): node evidence/api-probe.mjs
const B = "http://localhost:4321/api";
for (let i = 0; i < 30; i++) { try { await fetch(B + "/products"); break; } catch { await new Promise(r => setTimeout(r, 1000)); } }
const j = async (path, opts = {}, cookie) => {
  const r = await fetch(B + path, { method: opts.method ?? "GET", headers: { "Content-Type": "application/json", ...(cookie ? { cookie } : {}) }, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const t = await r.text(); let d; try { d = JSON.parse(t) } catch { d = t }
  return { status: r.status, d, setCookie: r.headers.get("set-cookie") };
};
const login = async (email, password) => (await j("/login", { method: "POST", body: { email, password } })).setCookie.split(";")[0];
const reset = () => j("/test/reset", { method: "POST" });
const ship = { name: "Ana Garcia", address: "1234 Corrientes Ave" };
const card = { number: "4242424242424242" };
const log = (k, v) => console.log("\n## " + k + "\n" + JSON.stringify(v));

await reset();
const ana = await login("ana@shopnow.test", "Ana12345");
log("coupon FLOCK10", await j("/coupons/validate", { method: "POST", body: { code: "FLOCK10" } }));
log("coupon flock10", await j("/coupons/validate", { method: "POST", body: { code: "flock10" } }));
log("coupon ' FLOCK10 '", await j("/coupons/validate", { method: "POST", body: { code: " FLOCK10 " } }));

let r = await j("/checkout", { method: "POST", body: { items: [{ productId: 3, quantity: 2 }], coupons: ["FLOCK10", "FLOCK10", "BIENVENIDA15"], shipping: ship, card } }, ana);
log("checkout 3 coupons", { status: r.status, subtotal: r.d.subtotal, discount: r.d.discount, total: r.d.total, coupons: r.d.coupons });

await reset();
r = await j("/checkout", { method: "POST", body: { items: [{ productId: 8, quantity: 5 }], coupons: [], shipping: ship, card } }, ana);
log("checkout 5 chairs stock 2", { status: r.status, total: r.d.total });
log("chair after", (await j("/products/8")).d.stock);

await reset();
r = await j("/checkout", { method: "POST", body: { items: [{ productId: 1, quantity: 1 }, { productId: 3, quantity: -2 }], coupons: [], shipping: ship, card } }, ana);
log("checkout negative qty", { status: r.status, subtotal: r.d.subtotal, total: r.d.total });
log("tshirt stock after (seed 40)", (await j("/products/3")).d.stock);
r = await j("/checkout", { method: "POST", body: { items: [{ productId: 1, quantity: 0 }], coupons: [], shipping: ship, card } }, ana);
log("checkout qty 0", { status: r.status, total: r.d.total });
r = await j("/checkout", { method: "POST", body: { items: [{ productId: 1, quantity: 1.5 }], coupons: [], shipping: ship, card } }, ana);
log("checkout qty 1.5", { status: r.status, total: r.d.total });

await reset();
r = await j("/checkout", { method: "POST", body: { items: [{ productId: 1, quantity: 3 }], coupons: [], shipping: ship, card } }, ana);
log("8.35 x 3", { status: r.status, subtotal: r.d.subtotal, total: r.d.total });

log("ana GET /orders/3 (bruno's)", await j("/orders/3", {}, ana));
log("ana /orders", (await j("/orders", {}, ana)).d.map(o => [o.id, o.userId, o.createdAt, o.displayDate, o.displayTime]));
log("ana /payments", (await j("/payments", {}, ana)).d);

r = await j("/checkout", { method: "POST", body: { items: [{ productId: 1, quantity: 1 }], coupons: [], shipping: { name: "Ana García", address: "Av. Córdoba 1234" }, card } }, ana);
log("accented shipping", { status: r.status, d: r.d.error ?? r.d.id });
r = await j("/checkout", { method: "POST", body: { items: [{ productId: 1, quantity: 1 }], coupons: [], shipping: ship, card: { number: "4242424242420000" } } }, ana);
log("declined card", r);
log("payments after decline", (await j("/payments", {}, ana)).d.length);
log("no login checkout", (await j("/checkout", { method: "POST", body: { items: [{ productId: 1, quantity: 1 }], shipping: ship, card } })).status);
log("bad login", (await j("/login", { method: "POST", body: { email: "ana@shopnow.test", password: "x" } })).status);
log("search mug + Home", (await j("/products?q=MUG&category=Home")).d.map(p => p.id));
log("search category lowercase", (await j("/products?category=home")).d.map(p => p.id));
await reset();
