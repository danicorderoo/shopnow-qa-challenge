# Bugs found

Sorted by priority (most important first). Every bug was reproduced against a fresh install (`POST /api/test/reset`) and has a Playwright test that **fails today**. Environment: local, `npm run dev`, Chromium (Playwright 1.48.2), Node 24, Windows 11.

Evidence:
- `evidence/api-probe.mjs` reproduces the API bugs, and its output is in `evidence/api-probe-output.txt`.
- `evidence/capture.mjs` reproduces BUG-01 and BUG-08 in a browser and saves the screenshots.
- `evidence/verify-extra.mjs` checks the negative payment (BUG-02), 10 stacked coupons (BUG-04) and the cart shared between users, with output in `evidence/verify-extra-output.txt`.
- Playwright traces: `npx playwright test` → `test-results/*/trace.zip`.

| ID | Title | Severity | Priority | Source | Test |
|---|---|---|---|---|---|
| BUG-01 | Checkout says the payment failed, but the card was charged and the order created | Critical | P1 | Report 1 | `tests/checkout.spec.ts` |
| BUG-02 | Checkout accepts zero, negative and decimal quantities (negative totals, stock goes up) | Critical | P1 | Found by me | `tests/checkout.spec.ts` |
| BUG-03 | Any logged-in user can see another user's order (name, address, items) | Critical | P1 | Found by me | `tests/checkout.spec.ts` |
| BUG-04 | Checkout API stacks several coupons, including the same one twice | High | P1 | Found by me | `tests/checkout.spec.ts` |
| BUG-05 | Checkout sells more units than the stock; stock goes negative | High | P1 | Found by me | `tests/checkout.spec.ts` |
| BUG-06 | A coupon typed in lowercase is accepted but gives 0% discount | High | P1 | Report 2 | `tests/cart-bugs.spec.ts` |
| BUG-07 | Products added from the product list disappear from the cart on reload | High | P2 | Report 3 | `tests/cart-bugs.spec.ts` |
| BUG-08 | After reloading the cart, a second coupon can be applied | High | P2 | Found by me | `tests/cart-bugs.spec.ts` |
| BUG-09 | The cart can hold more units than the available stock | Medium | P2 | Found by me | `tests/cart-bugs.spec.ts` |
| BUG-10 | Line totals are rounded down: 3 × $8.35 shows $25.04 | Medium | P2 | Found by me | `tests/cart-bugs.spec.ts` |
| BUG-11 | Order date is shown in UTC, not Argentina time (late-evening orders show the next day) | Medium | P3 | Found by me | `tests/cart-bugs.spec.ts` |
| BUG-12 | Checkout rejects names and addresses with accents, ñ or º | Medium | P3 | Found by me (assumption A8) | `tests/checkout.spec.ts` |

---

## BUG-01 — Checkout says the payment failed, but the card was charged and the order created

- **Source:** user report 1 ("Sometimes when I pay it says it failed, but I still got charged.")
- **Type:** Integration
- **Severity:** Critical: real money is charged while the user is told the payment failed. Because the cart is not emptied and the message says "try again", the user retries and gets charged twice.
- **Priority:** P1. It affects every order over $100, which are the highest-value orders. It causes double charges, chargebacks and support load.
- **Preconditions:** logged in as Ana. Cart with a total over $100 (e.g. 1 × Ergonomic chair, $129.00). Valid card `4242424242424242`.
- **Steps to reproduce:**
  1. Log in as `ana@shopnow.test` / `Ana12345`.
  2. Open `/product/8` (Ergonomic chair) and click **Add to cart**.
  3. Go to checkout, fill in name `Ana Garcia`, address `1234 Corrientes Ave`, card `4242424242424242` and click **Pay**.
  4. After ~3 s the page shows "We couldn't process your payment. Please try again." Click **Pay** again.
  5. Open **My payments**.
- **Expected result:** the payment is approved (the card doesn't end in `0000`). The user is taken to the new order and charged once. If the result is really unknown, the UI must not say "failed" and must not invite a retry that charges again.
- **Actual result:** the error message is shown both times, the cart stays full, and **My payments** lists two approved payments of $129.00 (#4 and #5) with two orders.
- **Evidence:** `evidence/BUG-01-checkout-error.png`, `evidence/BUG-01-payments-charged-twice.png`
- **Automated test:** `tests/checkout.spec.ts` › `[BUG-01] an approved payment over $100 shows the order instead of a payment error`
- **Root cause in the code (optional):**
  - `app/web/src/pages/Checkout.tsx`: `PAYMENT_TIMEOUT_MS = 3000` aborts the request. The catch shows the generic "couldn't process" error for any non-API error, including a timeout.
  - `app/server/api.ts`, checkout handler: the simulated processor waits `4000` ms when `total > 100`, and the server keeps going and saves the payment and the order after the client gave up.
  - There is no idempotency key, so every retry creates another charge.

## BUG-02 — Checkout accepts zero, negative and decimal quantities

- **Source:** found by me (API)
- **Type:** Logic / Security
- **Severity:** Critical: a client can pay less than the price, or create orders with a negative total, and increase stock that doesn't exist.
- **Priority:** P1. It can be exploited by anyone with an account using a single request.
- **Preconditions:** logged in (session cookie `sid`).
- **Steps to reproduce:**
  1. `POST /api/login` with Ana's credentials.
  2. `POST /api/checkout` with `items: [{productId: 1, quantity: 1}, {productId: 3, quantity: -2}]`, a valid shipping address and card `4242424242424242`.
  3. `GET /api/products/3`.
  4. Repeat step 2 with `quantity: 0` and `quantity: 1.5`.
- **Expected result:** `400 invalid data` for any quantity that is not a whole number ≥ 1. No order or payment is created and stock doesn't change.
- **Actual result:**
  - Step 2: `201`, subtotal and total **−$20.35**, and an *approved* payment of −$20.35 appears in `GET /api/payments` (`evidence/verify-extra-output.txt`).
  - Step 3: Basic T-shirt stock goes from 40 to **42**.
  - Step 4: `quantity: 0` → `201` with total $0.00. `quantity: 1.5` → `201` charging $12.52 for "1.5 mugs".
- **Evidence:** `evidence/api-probe-output.txt` (sections "checkout negative qty", "qty 0", "qty 1.5")
- **Automated test:** `tests/checkout.spec.ts` › `[BUG-02] checkout rejects zero, negative and decimal quantities`
- **Root cause in the code (optional):** `app/server/api.ts`, checkout handler: `const quantity = Number(item.quantity)` with no validation. Stock is then updated with `product.stock -= line.quantity`.

## BUG-03 — Any logged-in user can see another user's order

- **Source:** found by me (API + UI)
- **Type:** Security
- **Severity:** Critical: it exposes other customers' personal data (full name, shipping address, what they bought and how much they paid). Order IDs are sequential, so all orders can be listed by counting up from 1.
- **Priority:** P1. This is a privacy and data-protection issue.
- **Preconditions:** logged in as Ana (user 1). Order #3 belongs to Bruno (user 2).
- **Steps to reproduce:**
  1. Log in as `ana@shopnow.test`.
  2. Open `http://localhost:4321/orders/3`, or call `GET /api/orders/3`.
- **Expected result:** `404` (or `403`) and "Order not found". `GET /api/orders` correctly lists only Ana's orders, so the detail endpoint should follow the same rule (assumption A5).
- **Actual result:** `200` with Bruno's order: "Ship to: Bruno Diaz, 742 Evergreen St, Rosario", Mechanical keyboard, total $80.91.
- **Evidence:** `evidence/api-probe-output.txt` (section "ana GET /orders/3")
- **Automated test:** `tests/checkout.spec.ts` › `[BUG-03] a user cannot see another user's order`
- **Root cause in the code (optional):** `app/server/api.ts`, `GET /orders/:id`: it finds the order by `id` only and never compares `order.userId` with `user.id`. The `user` variable is read but not used.
- **Scope checked (the leak is limited to this endpoint):** I checked every other order and payment endpoint as Ana against Bruno's data (`evidence/access-probe.mjs`, output in `evidence/access-probe-output.txt`):
  - `GET /api/orders` and `GET /api/payments` return only the session user's rows, even with `?userId=2`, `?user=2` or `?all=1`.
  - `checkout` ignores a `userId` sent in the body.
  - Without a session, or with a cookie from a session that logged out, the response is `401`.
  - There is no payment detail endpoint and no endpoint to cancel, refund or edit an order. `DELETE`/`PATCH`/`PUT /orders/3`, `POST /orders/3/cancel`, `POST /payments/3/refund` and `DELETE /payments/3` all return `404`, and Bruno's order and payment are unchanged afterwards.

## BUG-04 — Checkout API stacks several coupons, including the same one twice

- **Source:** found by me (API)
- **Type:** Logic / Security
- **Severity:** High: money is lost through extra discount. The spec says "only one per purchase".
- **Priority:** P1. One request is enough, and repeating the code N times gives N × the discount: with 10 × `BIENVENIDA15` the discount is 150 %, so the total goes negative (verified: total −$14.40 on a $28.70 cart, `evidence/verify-extra-output.txt`).
- **Preconditions:** logged in.
- **Steps to reproduce:**
  1. `POST /api/checkout` with `items: [{productId: 3, quantity: 2}]` (subtotal $28.70) and `coupons: ["FLOCK10", "FLOCK10", "BIENVENIDA15"]`.
- **Expected result:** `400` (only one coupon per purchase), or only one coupon applied (discount ≤ $4.31).
- **Actual result:** `201` with three coupons applied, discount **$10.05** (35 %) and total $18.65.
  - With 10 × `FLOCK10` (100 %), the order costs **$0.00** and an *approved* payment of $0.00 is recorded.
  - With 7 × `BIENVENIDA15` (105 %), the total is **−$1.47** and the approved payment is −$1.47.
  - There is no shipping or tax in the app, so the discount is taken directly from the subtotal and nothing stops the total at $0.00 (`evidence/coupon-probe-output.txt`).
- **Evidence:** `evidence/api-probe-output.txt` (section "checkout 3 coupons")
- **Automated test:** `tests/checkout.spec.ts` › `[BUG-04] checkout applies at most one coupon per purchase`
- **Root cause in the code (optional):** `app/server/api.ts`, checkout handler: it loops over every code in `coupons` and `cartTotals` sums all their discounts. The "one coupon" rule exists only in the frontend (`cart.tsx`), which is also broken (BUG-08). `app/shared/money.ts` `cartTotals` computes `total = subtotal − discount` with no lower bound of 0.

## BUG-05 — Checkout sells more units than the stock; stock goes negative

- **Source:** found by me (API)
- **Type:** Logic / Data
- **Severity:** High: overselling means orders that can't be fulfilled and refunds. Stock data becomes invalid (negative).
- **Priority:** P1. The `409 out of stock` response in `docs/API.md` is never returned.
- **Preconditions:** logged in. Ergonomic chair (id 8) has stock 2.
- **Steps to reproduce:**
  1. `POST /api/checkout` with `items: [{productId: 8, quantity: 5}]`, valid shipping and card.
  2. `GET /api/products/8`.
- **Expected result:** `409 out of stock`. Stock stays at 2.
- **Actual result:** `201`, an order of 5 chairs for $645.00 is created and charged, and stock is **−3**.
- **Other ways to reach it (all verified, chair with stock 2):**
  - **Same product on several lines.** The API accepts a repeated `productId` in `items` and creates one order line for each:
    - `[2, 2]` → `201`, 4 chairs for $516, stock **−2**. Each line is within the stock on its own, so a fix that only checks line by line would still let this through.
    - `[1, 1, 1]` → `201`, stock −1.
    - `[1, 1]` → `201`, stock exactly 0 (correct).
  - **Consecutive orders.** Two orders of 1 chair leave the stock at exactly 0, which is correct. At that point the UI blocks it: the detail page shows "Available stock: 0" with no Add button, and the list shows "Out of stock" disabled. A third order through the API still gets `201` and stock goes to −1.
  - **Stale cart (the realistic case).** Bruno has 2 chairs in his cart. Ana buys the last 2 (stock 0). Bruno pays from the UI: he sees "We couldn't process your payment" (because of BUG-01, since the total is $258 > $100), but the server finishes later and charges him **$258.00**, and stock ends at **−2**. The cart never re-checks stock before paying.
- **Evidence:** `evidence/api-probe-output.txt` (sections "checkout 5 chairs stock 2", "chair after"); `evidence/stock-probe.mjs` and `evidence/stock-probe-output.txt` (repeated lines, consecutive orders, stale cart)
- **Automated test:** `tests/checkout.spec.ts`:
  - `[BUG-05] checkout does not sell more units than the available stock`
  - `[BUG-05] the same product split across several lines cannot exceed the stock`
  - `[BUG-05] once a product reaches stock 0, the next order is rejected`
- **Root cause in the code (optional):** `app/server/api.ts`, checkout handler: it never compares `quantity` with `product.stock` before charging. A correct check must add up the quantities per `productId` across all lines, and must be done atomically with the stock update. Between the check and `save(fresh)` there is a 0.7–4 s `await sleep(...)` (the simulated processor), so two simultaneous checkouts could both pass a check done before the wait.

## BUG-06 — A coupon typed in lowercase is accepted but gives 0% discount

- **Source:** user report 2 ("The discount code is accepted but the price doesn't change.")
- **Type:** Logic
- **Severity:** High: the customer doesn't get a discount they are owed, and the price shown is wrong. The spec says codes are case-insensitive.
- **Priority:** P1. Coupons are a marketing tool, and many users type codes in lowercase.
- **Preconditions:** cart with 2 × Basic T-shirt (subtotal $28.70).
- **Steps to reproduce:**
  1. Open `/product/3`, choose quantity 2 and click **Add to cart**.
  2. Go to **Cart**, type `flock10` and click **Apply**.
- **Expected result:** "Coupon FLOCK10 applied (10%)", discount −$2.87, total $25.83, the same as with `FLOCK10`.
- **Actual result:** "Coupon flock10 applied (0%)", discount −$0.00, total $28.70. `POST /api/coupons/validate {"code":"flock10"}` returns `200 {"code":"flock10","percent":0}`. The same happens with spaces around the code (`" flock10 "`). It also happens at the server: `POST /api/checkout` with `coupons: ["flock10"]` returns `201`, stores the coupon at 0 % and charges the full $28.70 (`evidence/coupon-probe-output.txt`).
- **Evidence:** `evidence/api-probe-output.txt` (section "coupon flock10"); trace from the test
- **Automated test:** `tests/cart-bugs.spec.ts` › `[BUG-06] a coupon typed in lowercase applies the same discount as in uppercase`
- **Root cause in the code (optional):** `app/server/api.ts`, `findCoupon`: the code is found case-insensitively (`key`), but the percent is read with what the user typed, `COUPONS[typed] ?? 0`, instead of `COUPONS[key]`.

## BUG-07 — Products added from the product list disappear from the cart on reload

- **Source:** user report 3 ("Some things disappear from my cart when I reload the page.")
- **Type:** Logic (frontend)
- **Severity:** High: it breaks the spec rule "the cart persists even if the user closes the browser", and it leads to lost sales.
- **Priority:** P2. No money is lost directly, but "Add" on the product list is the main way to add products.
- **Preconditions:** empty cart.
- **Steps to reproduce:**
  1. Go to **Products** and click **Add** on Ceramic mug. The header shows "Cart (1)".
  2. Reload the page (F5) or close and reopen the browser.
- **Expected result:** "Cart (1)" and the mug is still in the cart.
- **Actual result:** "Cart (0)" and the cart is empty. Products added from the detail page are kept, so the user sees only "some things" disappear.
- **Evidence:** trace from the test
- **Automated test:** `tests/cart-bugs.spec.ts` › `[BUG-07] products added from the product list are still in the cart after reloading`
- **Root cause in the code (optional):** `app/web/src/pages/Catalog.tsx` `addToCart` calls `cart.setItems(...)` directly instead of `cart.add(...)`, so `writeStoredCart` (localStorage) is never called.

## BUG-08 — After reloading the cart, a second coupon can be applied

- **Source:** found by me (UI)
- **Type:** Logic (frontend)
- **Severity:** High: two discounts on one purchase (25 % instead of 10 %), which loses money and breaks "only one per purchase". The server accepts it too (BUG-04).
- **Priority:** P2. Any user can hit this by accident with a reload, with no technical knowledge.
- **Preconditions:** cart with 2 × Basic T-shirt ($28.70).
- **Steps to reproduce:**
  1. In **Cart**, apply `FLOCK10`. "Coupon FLOCK10 applied (10%)" is shown.
  2. Reload the page.
  3. Type `BIENVENIDA15` and click **Apply**.
- **Expected result:** the message "Only one coupon can be used per purchase." Total stays at $25.83.
- **Actual result:** both coupons are applied ("FLOCK10 (10%)" and "BIENVENIDA15 (15%)"), and the total is **$21.52**. That total is then charged at checkout.
- **Evidence:** `evidence/BUG-08-two-coupons.png`
- **Automated test:** `tests/cart-bugs.spec.ts` › `[BUG-08] a second coupon cannot be applied after reloading the cart`
- **Root cause in the code (optional):** `app/web/src/cart.tsx`: the rule uses `couponAppliedRef`, which starts as `false` on every page load, even though the coupons are restored from localStorage. It should check `coupons.length > 0`.

## BUG-09 — The cart can hold more units than the available stock

- **Source:** found by me (UI)
- **Type:** Logic (frontend)
- **Severity:** Medium: the spec says "users can't buy more than the available stock". Combined with BUG-05, the order then goes through and is oversold.
- **Priority:** P2. The fix belongs together with BUG-05.
- **Preconditions:** empty cart. Ergonomic chair stock 2, Bluetooth headphones stock 3.
- **Steps to reproduce:**
  1. Open `/product/8`, choose quantity 2 and click **Add to cart**. Then do the same again.
  2. Go to **Cart**.
  3. Alternatively: on **Products**, click **Add** on Bluetooth headphones 4 times and open **Cart**.
- **Expected result:** the chair line has at most 2 units and the headphones at most 3, or the user gets a "not enough stock" message.
- **Actual result:** the chair line shows **4** (the input has `max=2` but its value is 4), and the headphones show 4. Both can be paid at checkout.
- **Evidence:** trace from the test
- **Automated test:** `tests/cart-bugs.spec.ts` › `[BUG-09] the cart never holds more units than the available stock`
- **Root cause in the code (optional):** `app/web/src/cart.tsx`: `add` and `mergeItem` add quantities without capping them to `product.stock`. Only `updateQuantity` caps.

## BUG-10 — Line totals are rounded down: 3 × $8.35 shows $25.04

- **Source:** found by me (UI + API)
- **Type:** Logic
- **Severity:** Medium: wrong amounts in cart, checkout, order and payment, by one cent per line. It is small but systematic, and it shows up in accounting.
- **Priority:** P2. It affects common prices: 3 × $8.35, 6 × $8.35, 3 × $39.90 ($119.69 instead of $119.70).
- **Preconditions:** empty cart.
- **Steps to reproduce:**
  1. Open `/product/1` (Ceramic mug, $8.35), choose quantity 3 and click **Add to cart**.
  2. Go to **Cart**.
- **Expected result:** line total and total **$25.05**.
- **Actual result:** **$25.04**. The order created with that cart is also charged $25.04.
- **Evidence:** `evidence/api-probe-output.txt` (section "8.35 x 3")
- **Automated test:** `tests/cart-bugs.spec.ts` › `[BUG-10] line totals are rounded to the nearest cent`
- **Root cause in the code (optional):** `app/shared/money.ts`, `lineTotal`: `Math.floor(price * quantity * 100) / 100`. Because 8.35 × 3 = 25.049999… in floating point, `floor` loses a cent. It should round (`Math.round`) or work in integer cents.

## BUG-11 — Order date is shown in UTC, not Argentina time

- **Source:** found by me (UI + API)
- **Type:** Logic
- **Severity:** Medium: orders placed between 21:00 and 23:59 in Argentina show the next day's date. The date and time don't match each other.
- **Priority:** P3. No money is lost, but it causes confusion and support questions ("I didn't buy that on the 15th"), and the spec requires Argentina time.
- **Preconditions:** logged in as Ana. Order #2 was created on `2026-10-15T02:30:00Z`, which is 14 Oct 23:30 in Buenos Aires.
- **Steps to reproduce:**
  1. Log in as Ana and open **My orders** → order #2.
- **Expected result:** "Date: 10/14/2026 · 23:30".
- **Actual result:** "Date: **10/15/2026** · 23:30". The time is converted to Argentina time but the date is not. The list in **My orders** also shows 10/15/2026.
- **Evidence:** `evidence/api-probe-output.txt` (section "ana /orders")
- **Automated test:** `tests/cart-bugs.spec.ts` › `[BUG-11] order dates are shown in Argentina time`
- **Root cause in the code (optional):** `app/server/api.ts`, `formatOrderDate`: the time uses `Intl.DateTimeFormat` with `America/Argentina/Buenos_Aires`, but the date is taken from `iso.slice(0, 10)`, which is the UTC date.

## BUG-12 — Checkout rejects names and addresses with accents, ñ or º

- **Source:** found by me (UI + API). It depends on assumption A8 in `ANALYSIS.md`.
- **Type:** Logic / UI
- **Severity:** Medium: customers with a common Spanish name or street ("García", "Peña", "Av. Córdoba", "3º B") can't buy, and the error message ("Please fill in the shipping details.") doesn't say why.
- **Priority:** P3. There is a workaround (typing without accents), but it blocks real customers. If the PO confirms ASCII-only is intended, this becomes a misleading error message.
- **Preconditions:** logged in. Cart with any product.
- **Steps to reproduce:**
  1. At checkout, enter name `Ana García Peña`, address `Av. Córdoba 1234, 3º B` and card `4242424242424242`.
  2. Click **Pay**.
- **Expected result:** the order is created.
- **Actual result:** "Please fill in the shipping details." The API returns `400` even though both fields are filled in.
- **Evidence:** `evidence/api-probe-output.txt` (section "accented shipping")
- **Automated test:** `tests/checkout.spec.ts` › `[BUG-12] checkout accepts names and addresses with Spanish characters`
- **Root cause in the code (optional):** `app/server/api.ts`, `SAFE_TEXT = /^[A-Za-z0-9 .,#/-]+$/` allows only ASCII.

---

## Observations (not reported as bugs)

- `tests/cart.spec.ts` › "the cart total is calculated correctly" only checks that the total is visible, not its value. It passes even with BUG-10. I left it as it is (it belongs to the team) and covered the value in BUG-10.
- The cart is stored per browser, not per user: after Ana logs out, Bruno sees Ana's cart and coupon. The spec doesn't define this, so it is question 7 in `ANALYSIS.md`, not a bug.
- Searching by category is case-sensitive in the API (`?category=home` returns nothing). The UI always sends the exact value, so users aren't affected.
- The confirmation email can't be verified locally (assumption A10).
- **Authentication of protected endpoints holds.** I called `POST /api/checkout`, `GET /api/orders`, `GET /api/payments` and `GET /api/me` with these cookies: none, an empty `sid`, a random UUID, a valid sid with one extra character, a valid sid with its last character changed, the name written `SID=`, the sid of a session that logged out, and `sid=1`. All of them return `401 "You need to log in."`. No payment was created (`evidence/session-probe.mjs`, output in `evidence/session-probe-output.txt`). The login cookie is `HttpOnly; SameSite=Lax`.
- **Sessions never expire.** Sessions are kept in memory with no time limit (`app/server/api.ts`, `const sessions = new Map()`) and the cookie has no `Max-Age`. A session only ends on logout or when the server restarts, so a stolen or forgotten `sid` works indefinitely. The spec doesn't define a session lifetime (question 12 in `ANALYSIS.md`), so this is not reported as a bug.
- **Losing the session in the middle of checkout:** if the cookie disappears before clicking **Pay**, the page shows "You need to log in." but the header still says "Log out (Ana)", and the user is not sent to the login page. The cart is kept and no charge happens, so the spec rule ("must log in before paying") holds, but the screen contradicts itself (`evidence/session-lost-at-checkout.png`, `evidence/session-ui-probe-output.txt`).
- **Invalid coupon codes are rejected the same way in both endpoints** (`evidence/coupon-probe.mjs`, output in `evidence/coupon-probe-output.txt`).
  - `POST /api/coupons/validate` returns `404` for an unknown code, an empty code, spaces only, `"FLOCK 10"`, `"FLOCK10X"`, a 5,000-character code, a missing `code`, `null` and a number.
  - `POST /api/checkout` returns `400` with no payment for `["NOPE"]`, `[""]`, `["   "]` and `["FLOCK10","NOPE"]`.
  - In the cart, an unknown code shows "This coupon does not exist.", and Apply is disabled for a code made only of spaces.
  - Applying `FLOCK10` twice in the same visit shows "Only one coupon can be used per purchase." Only after a reload does this break (BUG-08).
  - Small issues, not reported:
    - With an empty code the message reads "Coupon  does not exist." (blank name).
    - `coupons: "FLOCK10"` sent as a string instead of a list is ignored silently and the order is charged in full, instead of returning `400 invalid data`.
    - `{"code": ["FLOCK10"]}` is accepted as `FLOCK10`.
- **Expired, inactive and minimum-purchase coupons can't be tested.** Coupons in the code only have a code and a percent (`app/server/api.ts`, `COUPONS`): no expiry date, active flag, minimum amount or usage limit. The spec doesn't mention them either (question 2 in `ANALYSIS.md`).
- **The discount is applied to the subtotal.** There is no shipping or tax anywhere in the app (assumption A1), so "before or after tax/shipping" doesn't apply. A total of $0.00 or less can only be reached by stacking coupons, which is BUG-04.
- An order with a repeated `productId` (possible only through the API) shows correctly on its detail page. The browser console logs a React warning, "Encountered two children with the same key", because `OrderDetail.tsx` uses `productId` as the row key. It is cosmetic. The real fix is for checkout to merge or reject repeated products (`evidence/stock-probe-output.txt`).
- An unknown `GET /api/...` path (e.g. `GET /api/payments/3`) returns `200` with the app's HTML instead of a JSON `404`. The SPA fallback catches it because the API router has no 404 handler. No data is exposed, but API clients can mistake it for a success. `docs/API.md` doesn't define this, so it is not reported as a bug (`evidence/access-probe-output.txt`).
