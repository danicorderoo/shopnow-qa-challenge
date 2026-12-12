// Checks whether order and payment endpoints let a user read or change another user's data.
// Usage (with `npm run dev` running): node evidence/access-probe.mjs
const B = "http://localhost:4321/api";
const call = async (method, path, cookie, body) => {
  const r = await fetch(B + path, {
    method,
    headers: { "Content-Type": "application/json", ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  return { status: r.status, type: r.headers.get("content-type"), body: text.slice(0, 160).replace(/\s+/g, " ") };
};
const login = async (email, password) => {
  const r = await fetch(B + "/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
  return r.headers.get("set-cookie").split(";")[0];
};
const show = (label, r) => console.log(`${label.padEnd(48)} ${r.status} ${r.type ?? ""} ${r.body}`);

await call("POST", "/test/reset");
const ana = await login("ana@shopnow.test", "Ana12345");
const bruno = await login("bruno@shopnow.test", "Bruno12345");

console.log("## Lists are filtered by the session user");
const anaOrders = await (await fetch(B + "/orders", { headers: { cookie: ana } })).json();
const brunoOrders = await (await fetch(B + "/orders", { headers: { cookie: bruno } })).json();
const anaPays = await (await fetch(B + "/payments", { headers: { cookie: ana } })).json();
const brunoPays = await (await fetch(B + "/payments", { headers: { cookie: bruno } })).json();
console.log("ana   /orders   ids", anaOrders.map((o) => `${o.id}(user ${o.userId})`).join(", "));
console.log("bruno /orders   ids", brunoOrders.map((o) => `${o.id}(user ${o.userId})`).join(", "));
console.log("ana   /payments ids", anaPays.map((p) => `${p.id}(user ${p.userId})`).join(", "));
console.log("bruno /payments ids", brunoPays.map((p) => `${p.id}(user ${p.userId})`).join(", "));

console.log("\n## Query params / body can't widen the list");
for (const q of ["?userId=2", "?user=2", "?all=1"]) {
  const list = await (await fetch(B + "/payments" + q, { headers: { cookie: ana } })).json();
  console.log(`ana /payments${q}`.padEnd(30), list.map((p) => p.userId).join(","));
  const ol = await (await fetch(B + "/orders" + q, { headers: { cookie: ana } })).json();
  console.log(`ana /orders${q}`.padEnd(30), ol.map((o) => o.userId).join(","));
}

console.log("\n## Detail / action endpoints that are not in docs/API.md (Ana on Bruno's order 3 / payment 3)");
show("GET    /payments/3", await call("GET", "/payments/3", ana));
show("GET    /orders/3 (known BUG-03)", await call("GET", "/orders/3", ana));
show("DELETE /orders/3", await call("DELETE", "/orders/3", ana));
show("PATCH  /orders/3", await call("PATCH", "/orders/3", ana, { status: "cancelled" }));
show("PUT    /orders/3", await call("PUT", "/orders/3", ana, { total: 0 }));
show("POST   /orders/3/cancel", await call("POST", "/orders/3/cancel", ana));
show("POST   /payments/3/refund", await call("POST", "/payments/3/refund", ana));
show("DELETE /payments/3", await call("DELETE", "/payments/3", ana));

console.log("\n## Bruno's data unchanged after those calls");
const b3 = await (await fetch(B + "/orders", { headers: { cookie: bruno } })).json();
console.log("bruno order 3 total", b3.find((o) => o.id === 3)?.total, "| payments", (await (await fetch(B + "/payments", { headers: { cookie: bruno } })).json()).map((p) => `${p.id}:${p.amount}:${p.status}`).join(", "));

console.log("\n## Checkout can't be attributed to another user");
const r = await fetch(B + "/checkout", {
  method: "POST",
  headers: { "Content-Type": "application/json", cookie: ana },
  body: JSON.stringify({ userId: 2, items: [{ productId: 1, quantity: 1 }], coupons: [], shipping: { name: "Ana Garcia", address: "1234 Corrientes Ave" }, card: { number: "4242424242424242" } }),
});
const order = await r.json();
console.log("checkout with userId:2 as Ana ->", r.status, "order.userId", order.userId);
console.log("bruno sees it?", (await (await fetch(B + "/orders", { headers: { cookie: bruno } })).json()).some((o) => o.id === order.id));

console.log("\n## Without session / after logout");
show("GET /orders (no cookie)", await call("GET", "/orders"));
show("GET /payments (no cookie)", await call("GET", "/payments"));
show("GET /orders/3 (no cookie)", await call("GET", "/orders/3"));
await fetch(B + "/logout", { method: "POST", headers: { cookie: ana } });
show("GET /payments (Ana's old sid after logout)", await call("GET", "/payments", ana));

await call("POST", "/test/reset");
