// Extra checks for BUGS.md claims: negative payment recorded (BUG-02), 10x coupon (BUG-04), cart shared between users (observation).
// Usage (with `npm run dev` running): node evidence/verify-extra.mjs
import { chromium } from "@playwright/test";
const B="http://localhost:4321";
const br=await chromium.launch(); const page=await br.newPage();
const rq=page.request;
await rq.post(B+"/api/test/reset");
await rq.post(B+"/api/login",{data:{email:"ana@shopnow.test",password:"Ana12345"}});
const ship={name:"Ana Garcia",address:"1234 Corrientes Ave"},card={number:"4242424242424242"};
let r=await rq.post(B+"/api/checkout",{data:{items:[{productId:1,quantity:1},{productId:3,quantity:-2}],coupons:[],shipping:ship,card}});
console.log("BUG-02 checkout with quantity -2 -> status", r.status(), "| latest payment:", (await rq.get(B+"/api/payments").then(x=>x.json()))[0]);
r=await rq.post(B+"/api/checkout",{data:{items:[{productId:3,quantity:2}],coupons:Array(10).fill("BIENVENIDA15"),shipping:ship,card}});
const o=await r.json(); console.log("BUG-04 checkout with 10 x BIENVENIDA15 on a $28.70 cart -> status", r.status(), "| discount", o.discount.toFixed(2), "| total", o.total.toFixed(2));
await rq.post(B+"/api/test/reset");
// shared cart across users
await page.goto(B+"/login"); await page.getByTestId("login-email").fill("ana@shopnow.test"); await page.getByTestId("login-password").fill("Ana12345"); await page.getByTestId("login-submit").click(); await page.getByTestId("logout").waitFor();
await page.goto(B+"/product/1"); await page.getByTestId("add-to-cart").click();
await page.goto(B+"/cart"); await page.getByTestId("coupon-input").fill("FLOCK10"); await page.getByTestId("coupon-apply").click(); await page.getByTestId("coupon-applied").waitFor();
await page.getByTestId("logout").click(); await page.getByTestId("nav-login").waitFor();
await page.goto(B+"/login"); await page.getByTestId("login-email").fill("bruno@shopnow.test"); await page.getByTestId("login-password").fill("Bruno12345"); await page.getByTestId("login-submit").click(); await page.getByTestId("logout").waitFor();
await page.goto(B+"/cart"); console.log("Observation: Bruno logs in on Ana's browser and sees cart", await page.getByTestId("nav-cart").textContent(), await page.getByTestId("coupon-applied").allTextContents());
await rq.post(B+"/api/test/reset"); await br.close();
