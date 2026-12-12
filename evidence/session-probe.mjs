// Checks protected endpoints with a missing, invalid, tampered or logged-out session cookie.
// Usage (with `npm run dev` running): node evidence/session-probe.mjs
const B = "http://localhost:4321/api";
const checkoutBody = {
  items: [{ productId: 1, quantity: 1 }],
  coupons: [],
  shipping: { name: "Ana Garcia", address: "1234 Corrientes Ave" },
  card: { number: "4242424242424242" },
};
const loginAs = async (email, password) => {
  const r = await fetch(B + "/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
  return { cookie: r.headers.get("set-cookie") };
};

await fetch(B + "/test/reset", { method: "POST" });
const ana = await loginAs("ana@shopnow.test", "Ana12345");
console.log("Set-Cookie on login:", ana.cookie);
const sid = ana.cookie.split(";")[0].slice(4);
const loggedOut = (await loginAs("ana@shopnow.test", "Ana12345")).cookie.split(";")[0];
await fetch(B + "/logout", { method: "POST", headers: { cookie: loggedOut } });

const variants = {
  "no cookie": undefined,
  "empty sid": "sid=",
  "random sid": "sid=00000000-0000-0000-0000-000000000000",
  "valid sid + 1 char": `sid=${sid}x`,
  "valid sid, last char changed": `sid=${sid.slice(0, -1)}${sid.endsWith("a") ? "b" : "a"}`,
  "uppercase cookie name SID=": `SID=${sid}`,
  "sid of a logged-out session": loggedOut,
  "user id as sid (sid=1)": "sid=1",
  "valid sid (control)": `sid=${sid}`,
};

const before = (await (await fetch(B + "/payments", { headers: { cookie: `sid=${sid}` } })).json()).length;
for (const [label, cookie] of Object.entries(variants)) {
  const headers = { "Content-Type": "application/json", ...(cookie ? { cookie } : {}) };
  const orders = await fetch(B + "/orders", { headers });
  const payments = await fetch(B + "/payments", { headers });
  const me = await fetch(B + "/me", { headers });
  const checkout = label.includes("control")
    ? { status: "skipped" }
    : await fetch(B + "/checkout", { method: "POST", headers, body: JSON.stringify(checkoutBody) });
  const body = checkout.json ? await checkout.json() : {};
  console.log(
    label.padEnd(32),
    `orders ${orders.status}`, `payments ${payments.status}`, `me ${me.status}`,
    `checkout ${checkout.status}${body.error ? ` "${body.error}"` : ""}`,
  );
}
const after = (await (await fetch(B + "/payments", { headers: { cookie: `sid=${sid}` } })).json()).length;
console.log(`\nAna's payments before ${before}, after all unauthenticated checkouts ${after}`);
await fetch(B + "/test/reset", { method: "POST" });
