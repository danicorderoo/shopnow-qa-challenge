# Bugs found

Sorted by priority (most important first).

**How they were checked:**
- Every bug was reproduced from **fresh data** (`npm run reset`, or `POST /api/test/reset`) and, for UI bugs, an **empty cart** (new browser profile or cleared `localStorage`).
- Every bug has a Playwright test in `tests/` that **fails today**.

**Environment:** local `npm run dev` (http://localhost:4321), Chromium from Playwright 1.48.2, Node 24, Windows 11.

**API steps:** they use the `sid` cookie returned by `POST /api/login`. For example, with Ana: `{"email":"ana@shopnow.test","password":"Ana12345"}`. Shipping is `{"name":"Ana Garcia","address":"1234 Corrientes Ave"}` and the card is `{"number":"4242424242424242"}`, unless a step says otherwise.

**Evidence** (all in `evidence/`; each `*.mjs` runs with `node evidence/<file>` while the app is running):

| Script | What it reproduces | Output |
|---|---|---|
| `api-probe.mjs` | API bugs (BUG-02, 03, 04, 05, 06, 10, 11, 12) | `api-probe-output.txt` |
| `capture.mjs` | BUG-01 and BUG-08 in a browser | `capture-output.txt`, screenshots `BUG-01-*.png`, `BUG-08-two-coupons.png` |
| `capture-ui.mjs` | UI evidence for BUG-03, 06, 07, 08, 09, 10, 11, 12 | `capture-ui-output.txt` and `BUG-xx-*.png` |
| `verify-extra.mjs` | Negative payment (BUG-02), 10 stacked coupons (BUG-04), shared cart | `verify-extra-output.txt` |
| `coupon-probe.mjs` | Coupon edge cases | `coupon-probe-output.txt` |
| `stock-probe.mjs` | Stock edge cases (BUG-05) | `stock-probe-output.txt` |
| `access-probe.mjs` | Access to other users' orders and payments | `access-probe-output.txt` |
| `session-probe.mjs`, `session-ui-probe.mjs` | Missing or tampered sessions | `session-*-output.txt`, `session-lost-at-checkout.png` |

| ID | Title | Severity | Priority | Source | Test file |
|---|---|---|---|---|---|
| BUG-01 | Checkout says the payment failed, but the card was charged and the order created | Critical | P1 | User report 1 | `tests/checkout.spec.ts` |
| BUG-02 | Checkout accepts zero, negative and decimal quantities | Critical | P1 | Found by me | `tests/checkout.spec.ts` |
| BUG-03 | Any logged-in user can see another user's order | Critical | P1 | Found by me | `tests/checkout.spec.ts` |
| BUG-04 | Checkout API stacks several coupons, including the same one twice | High | P1 | Found by me | `tests/checkout.spec.ts` |
| BUG-05 | Checkout sells more units than the stock; stock goes negative | High | P1 | Found by me | `tests/checkout.spec.ts` |
| BUG-06 | A coupon typed in lowercase is accepted but gives 0% discount | High | P1 | User report 2 | `tests/cart-bugs.spec.ts` |
| BUG-07 | Products added from the product list disappear from the cart on reload | High | P2 | User report 3 | `tests/cart-bugs.spec.ts` |
| BUG-08 | After reloading the cart, a second coupon can be applied | High | P2 | Found by me | `tests/cart-bugs.spec.ts` |
| BUG-09 | The cart can hold more units than the available stock | Medium | P2 | Found by me | `tests/cart-bugs.spec.ts` |
| BUG-10 | Line totals are rounded down: 3 × $8.35 shows $25.04 | Medium | P2 | Found by me | `tests/cart-bugs.spec.ts` |
| BUG-11 | Order date is shown in UTC, not Argentina time | Medium | P3 | Found by me | `tests/cart-bugs.spec.ts` |
| BUG-12 | Checkout rejects names and addresses with accents, ñ or º | Medium | P3 | Found by me (assumption A8) | `tests/checkout.spec.ts` |

---

## BUG-01 — Checkout says the payment failed, but the card was charged and the order created

- **Source:** user report 1 ("Sometimes when I pay it says it failed, but I still got charged.")
- **Type:** Integration
- **Severity:** Critical: real money is charged while the user is told the payment failed. Because the cart is not emptied and the message says "try again", the user retries and is charged again.
- **Priority:** P1 — it hits every order over $100 (the most valuable ones). It causes double charges, chargebacks and support tickets.
- **Preconditions:** fresh data, empty cart. Logged in as Ana. Cart total over $100, e.g. 1 × Ergonomic chair at $129.00.
- **Steps to reproduce:**
  1. Log in as `ana@shopnow.test` / `Ana12345`.
  2. Open `/product/8` (Ergonomic chair) and click **Add to cart**.
  3. Go to **Cart** → **Go to checkout**. Fill in name `Ana Garcia`, address `1234 Corrientes Ave`, card `4242424242424242`, and click **Pay**.
  4. After about 3 s the page shows "We couldn't process your payment. Please try again." Click **Pay** again.
  5. Open **My payments**.
- **Expected result:** the card doesn't end in `0000`, so the payment is approved, the user lands on the new order, and is charged once. If the result is really unknown, the UI must not say "failed" and must not invite a retry that charges again (assumption A7).
- **Actual result:**
  - The error is shown both times and the cart stays full.
  - **My payments** lists two *approved* payments of $129.00 (#4 and #5) and two orders.
  - The same happens with a $258 cart (see BUG-05, stale cart).
- **Evidence:** `evidence/BUG-01-checkout-error.png`, `evidence/BUG-01-payments-charged-twice.png`, `evidence/capture-output.txt` (made by `evidence/capture.mjs`); `evidence/stock-probe-output.txt` ($258 case)
- **Automated test:** `tests/checkout.spec.ts` › `[BUG-01] an approved payment over $100 shows the order instead of a payment error`
- **Root cause in the code (optional):**
  - `app/web/src/pages/Checkout.tsx`: `PAYMENT_TIMEOUT_MS = 3000` aborts the request, and the catch shows the generic "couldn't process" message for any error that is not an API error, including the timeout.
  - `app/server/api.ts`, checkout handler: the simulated processor waits 4000 ms when `total > 100`. The server keeps going and saves the payment and the order after the client has given up.
  - There is no idempotency key, so every retry creates a new charge.

## BUG-02 — Checkout accepts zero, negative and decimal quantities

- **Source:** found by me (API)
- **Type:** Logic / Security
- **Severity:** Critical: a customer can pay less than the price or create orders with a negative total, and the "returned" units add stock that doesn't exist.
- **Priority:** P1 — anyone with an account can exploit it with one request.
- **Preconditions:** fresh data. Logged in as Ana through the API (`sid` cookie).
- **Steps to reproduce:**
  1. `POST /api/login` with Ana's credentials.
  2. `POST /api/checkout` with `items: [{"productId":1,"quantity":1},{"productId":3,"quantity":-2}]`, `coupons: []`, and the default shipping and card.
  3. `GET /api/products/3` and `GET /api/payments`.
  4. Repeat step 2 with `quantity: 0`, and then with `quantity: 1.5`.
- **Expected result:** `400 invalid data` for any quantity that is not a whole number ≥ 1. No order or payment is created and stock doesn't change.
- **Actual result:**
  - Step 2: `201`, subtotal and total **−$20.35**.
  - Step 3: Basic T-shirt stock goes from 40 to **42**, and an *approved* payment of **−$20.35** is listed.
  - Step 4: `quantity: 0` → `201`, order total $0.00. `quantity: 1.5` → `201`, $12.52 charged for "1.5 mugs".
- **Evidence:** `evidence/api-probe-output.txt` (sections "checkout negative qty", "checkout qty 0", "checkout qty 1.5", "tshirt stock after"), `evidence/verify-extra-output.txt` (the approved −$20.35 payment)
- **Automated test:** `tests/checkout.spec.ts` › `[BUG-02] checkout rejects zero, negative and decimal quantities`
- **Root cause in the code (optional):** `app/server/api.ts`, checkout handler: `const quantity = Number(item.quantity)` has no validation, and stock is then changed with `product.stock -= line.quantity`.

## BUG-03 — Any logged-in user can see another user's order

- **Source:** found by me (API + UI)
- **Type:** Security
- **Severity:** Critical: it exposes other customers' personal data (full name, shipping address, what they bought and how much they paid). Order IDs are sequential, so every order can be read by counting up from 1.
- **Priority:** P1 — privacy and data-protection issue.
- **Preconditions:** fresh data. Order #3 belongs to Bruno (user 2).
- **Steps to reproduce:**
  1. Log in as `ana@shopnow.test` / `Ana12345`.
  2. Open `http://localhost:4321/orders/3`, or call `GET /api/orders/3` with Ana's cookie.
- **Expected result:** `404` (or `403`) and "Order not found". `GET /api/orders` already lists only Ana's own orders, and the detail endpoint should follow the same rule (assumption A5).
- **Actual result:**
  - The request returns `200` with Bruno's order, and the page shows "Ship to: Bruno Diaz, 742 Evergreen St, Rosario", a Mechanical keyboard, total $80.91.
  - The leak is limited to this endpoint. I checked the others (`evidence/access-probe-output.txt`):
    - `GET /api/orders` and `GET /api/payments` return only the session user's rows, even with `?userId=2`, `?user=2` or `?all=1`.
    - `POST /api/checkout` ignores a `userId` in the body.
    - There is no endpoint for payment detail, cancel, refund or edit. `GET /payments/3` returns the SPA's HTML. `DELETE`/`PATCH`/`PUT /orders/3`, `POST /orders/3/cancel`, `POST /payments/3/refund` and `DELETE /payments/3` all return `404`, and Bruno's data is unchanged.
- **Evidence:** `evidence/BUG-03-other-user-order.png`, `evidence/capture-ui-output.txt` (line "BUG-03"), `evidence/api-probe-output.txt` (section "ana GET /orders/3 (bruno's)"), `evidence/access-probe-output.txt`
- **Automated test:** `tests/checkout.spec.ts` › `[BUG-03] a user cannot see another user's order`
- **Root cause in the code (optional):** `app/server/api.ts`, `GET /orders/:id`: the order is looked up by `id` only and `order.userId` is never compared with `user.id`. The `user` variable is read but not used.

## BUG-04 — Checkout API stacks several coupons, including the same one twice

- **Source:** found by me (API)
- **Type:** Logic / Security
- **Severity:** High: money is lost through extra discount, against the spec's "only one per purchase" (assumption A3).
- **Priority:** P1 — one request is enough, and repeating a code N times multiplies the discount, down to a $0.00 or negative total.
- **Preconditions:** fresh data. Logged in as Ana through the API.
- **Steps to reproduce:**
  1. `POST /api/checkout` with `items: [{"productId":3,"quantity":2}]` (subtotal $28.70), `coupons: ["FLOCK10","FLOCK10","BIENVENIDA15"]`, and the default shipping and card.
- **Expected result:** `400` (only one coupon per purchase), or only one coupon applied (discount ≤ $4.31).
- **Actual result:**
  - `201` with three coupons applied, discount **$10.05** (35 %) and total $18.65.
  - The same request with more repeated codes (the app has no shipping or tax, so the discount comes straight off the subtotal and the total has no floor at $0.00):

    | Coupons | Total | Payment recorded (approved) |
    |---|---|---|
    | 10 × `FLOCK10` (100 %) | **$0.00** | $0.00 |
    | 7 × `BIENVENIDA15` (105 %) | **−$1.47** | −$1.47 |
    | 10 × `BIENVENIDA15` (150 %) | **−$14.40** (discount $43.10) | — |
- **Evidence:** `evidence/api-probe-output.txt` (section "checkout 3 coupons"), `evidence/coupon-probe-output.txt` (100 % and 105 %), `evidence/verify-extra-output.txt` (150 %)
- **Automated test:** `tests/checkout.spec.ts` › `[BUG-04] checkout applies at most one coupon per purchase`
- **Root cause in the code (optional):**
  - `app/server/api.ts`, checkout handler: it accepts every code in `coupons`.
  - `app/shared/money.ts`, `cartTotals`: it adds all their discounts and computes `total = subtotal − discount` with no lower bound.
  - The "one coupon" rule exists only in the frontend (`app/web/src/cart.tsx`), and it is broken there too (BUG-08).

## BUG-05 — Checkout sells more units than the stock; stock goes negative

- **Source:** found by me (API + UI)
- **Type:** Logic / Data
- **Severity:** High: overselling means orders that can't be fulfilled, refunds, and invalid (negative) stock.
- **Priority:** P1 — the `409 out of stock` response documented in `docs/API.md` is never returned.
- **Preconditions:** fresh data (Ergonomic chair, id 8, stock 2, $129). Logged in through the API.
- **Steps to reproduce:**
  1. `POST /api/checkout` with `items: [{"productId":8,"quantity":5}]`, and the default shipping and card.
  2. `GET /api/products/8`.
- **Expected result:** `409 out of stock`. Stock stays at 2.
- **Actual result:**
  - `201`: an order of 5 chairs for $645.00 is created and charged, and stock is **−3**.
  - Other ways to get there, all verified from fresh data:
    - **Same product on several lines.** The API accepts a repeated `productId` and creates one line per entry:
      - `[2, 2]` → `201`, $516, stock **−2**. Each line is within the stock on its own, so a fix that only checks line by line still lets this through.
      - `[1, 1, 1]` → `201`, stock −1.
      - `[1, 1]` → stock exactly 0, which is correct.
    - **Consecutive orders.** Two orders of 1 chair bring the stock to exactly 0, which is correct. At that point the UI blocks it: the detail page shows "Available stock: 0" with no Add button, and the list shows a disabled "Out of stock". A third order through the API still gets `201`, and stock goes to −1.
    - **Stale cart (the realistic case):**
      1. Bruno has 2 chairs in his cart.
      2. Ana buys the last 2, so stock is 0.
      3. Bruno pays from the UI and sees "We couldn't process your payment" (BUG-01, because the total is $258).
      4. The server finishes anyway, charges him **$258.00**, and stock ends at **−2**.
- **Evidence:** `evidence/api-probe-output.txt` (sections "checkout 5 chairs stock 2", "chair after"), `evidence/stock-probe-output.txt` (repeated lines, consecutive orders, stale cart)
- **Automated test:** `tests/checkout.spec.ts`:
  - `[BUG-05] checkout does not sell more units than the available stock`
  - `[BUG-05] the same product split across several lines cannot exceed the stock`
  - `[BUG-05] once a product reaches stock 0, the next order is rejected`
- **Root cause in the code (optional):**
  - `app/server/api.ts`, checkout handler: `quantity` is never compared with `product.stock` before charging.
  - A correct check has to add up the quantities per `productId` across all lines, and has to be atomic with the stock update. Today there is a 0.7–4 s `await sleep(...)` between reading the data and `save(fresh)`, so a check done before that wait could let two simultaneous checkouts through. This race was not tested.

## BUG-06 — A coupon typed in lowercase is accepted but gives 0% discount

- **Source:** user report 2 ("The discount code is accepted but the price doesn't change.")
- **Type:** Logic
- **Severity:** High: the customer doesn't get a discount they are owed and the price shown is wrong, against the spec ("codes are case-insensitive").
- **Priority:** P1 — coupons drive sales, and any code typed in lowercase gets no discount, with no warning to the user.
- **Preconditions:** fresh data, empty cart.
- **Steps to reproduce:**
  1. Open `/product/3` (Basic T-shirt, $14.35), choose quantity 2, and click **Add to cart** (subtotal $28.70).
  2. Go to **Cart**, type `flock10` and click **Apply**.
- **Expected result:** "Coupon FLOCK10 applied (10%)", discount −$2.87, total $25.83, the same as with `FLOCK10`.
- **Actual result:**
  - The cart shows "Coupon flock10 applied (0%)", discount −$0.00, total $28.70.
  - `POST /api/coupons/validate {"code":"flock10"}` returns `200 {"code":"flock10","percent":0}`. The same happens with `" flock10 "`.
  - `POST /api/checkout` with `coupons: ["flock10"]` returns `201`, stores the coupon at 0 % and charges the full $28.70.
- **Evidence:** `evidence/BUG-06-lowercase-coupon.png`, `evidence/capture-ui-output.txt` (line "BUG-06"), `evidence/api-probe-output.txt` (section "coupon flock10"), `evidence/coupon-probe-output.txt`
- **Automated test:** `tests/cart-bugs.spec.ts` › `[BUG-06] a coupon typed in lowercase applies the same discount as in uppercase`
- **Root cause in the code (optional):** `app/server/api.ts`, `findCoupon`: the code is matched case-insensitively (`key`), but the percent is read with the typed text, `COUPONS[typed] ?? 0`, instead of `COUPONS[key]`.

## BUG-07 — Products added from the product list disappear from the cart on reload

- **Source:** user report 3 ("Some things disappear from my cart when I reload the page.")
- **Type:** Logic
- **Severity:** High: it breaks the spec rule "the cart persists even if the user closes the browser", and it loses sales.
- **Priority:** P2 — no money is lost directly, but "Add" on the product list is the quickest way to add products.
- **Preconditions:** fresh data, empty cart.
- **Steps to reproduce:**
  1. Go to **Products** and click **Add** on Ceramic mug. The header shows "Cart (1)".
  2. Reload the page (F5).
- **Expected result:** still "Cart (1)", with the mug in the cart.
- **Actual result:**
  - "Cart (0)" and the cart is empty. `localStorage["shopnow.cart"]` is `null`: nothing was saved, so closing the browser loses the item too.
  - Products added from the detail page are kept, which is why the user sees only "some things" disappear.
- **Evidence:** `evidence/BUG-07-cart-empty-after-reload.png`, `evidence/capture-ui-output.txt` (line "BUG-07")
- **Automated test:** `tests/cart-bugs.spec.ts` › `[BUG-07] products added from the product list are still in the cart after reloading`
- **Root cause in the code (optional):** `app/web/src/pages/Catalog.tsx`, `addToCart`: it calls `cart.setItems(...)` directly instead of `cart.add(...)`, so `writeStoredCart` (localStorage) never runs.

## BUG-08 — After reloading the cart, a second coupon can be applied

- **Source:** found by me (UI)
- **Type:** Logic
- **Severity:** High: two discounts on one purchase (25 % instead of 10 %), against "only one per purchase". The server accepts it too (BUG-04).
- **Priority:** P2 — any user can trigger it by accident with a reload, without any technical knowledge.
- **Preconditions:** fresh data, empty cart. Logged in as Ana (only needed for the last step).
- **Steps to reproduce:**
  1. Open `/product/3`, choose quantity 2, and click **Add to cart** ($28.70).
  2. In **Cart**, apply `FLOCK10`. "Coupon FLOCK10 applied (10%)" is shown.
  3. Reload the page.
  4. Type `BIENVENIDA15` and click **Apply**.
  5. Go to checkout and pay with the default details.
- **Expected result:** at step 4, "Only one coupon can be used per purchase." and the total stays $25.83. Without a reload the rule works: applying `FLOCK10` a second time in the same visit shows that message (`evidence/coupon-probe-output.txt`).
- **Actual result:**
  - Both coupons are applied ("FLOCK10 (10%)" and "BIENVENIDA15 (15%)"), and the total is **$21.52**.
  - At step 5 the order is created with discount −$7.18, total $21.52, and an approved payment of $21.52.
- **Evidence:** `evidence/BUG-08-two-coupons.png` (made by `evidence/capture.mjs`), `evidence/BUG-08-order-charged-two-coupons.png`, `evidence/capture-ui-output.txt` (line "BUG-08")
- **Automated test:** `tests/cart-bugs.spec.ts` › `[BUG-08] a second coupon cannot be applied after reloading the cart`
- **Root cause in the code (optional):** `app/web/src/cart.tsx`: the rule relies on `couponAppliedRef`, which starts as `false` on every page load even though the coupons are restored from localStorage. It should check `coupons.length > 0`.

## BUG-09 — The cart can hold more units than the available stock

- **Source:** found by me (UI)
- **Type:** Logic
- **Severity:** Medium: against "users can't buy more than the available stock". Combined with BUG-05, the order then goes through and is oversold.
- **Priority:** P2 — it should be fixed together with BUG-05.
- **Preconditions:** fresh data (Ergonomic chair stock 2, Bluetooth headphones stock 3), empty cart.
- **Steps to reproduce:**
  1. Open `/product/8`, choose quantity 2, and click **Add to cart**. Repeat this step once.
  2. Go to **Products** and click **Add** on Bluetooth headphones 4 times.
  3. Open **Cart**.
- **Expected result:** at most 2 chairs and 3 headphones in the cart, or a "not enough stock" message.
- **Actual result:**
  - The chair line shows **4**: its input has `max=2` but a value of 4.
  - The headphones line shows **4**.
  - The checkout API accepts these quantities (BUG-05).
- **Evidence:** `evidence/BUG-09-cart-over-stock.png`, `evidence/capture-ui-output.txt` (line "BUG-09")
- **Automated test:** `tests/cart-bugs.spec.ts` › `[BUG-09] the cart never holds more units than the available stock`
- **Root cause in the code (optional):** `app/web/src/cart.tsx`: `add` and `mergeItem` add quantities without capping them at `product.stock`. Only `updateQuantity` caps.

## BUG-10 — Line totals are rounded down: 3 × $8.35 shows $25.04

- **Source:** found by me (UI + API)
- **Type:** Logic
- **Severity:** Medium: wrong amounts in the cart, the checkout, the order and the payment, by one cent per affected line. Small, but systematic and visible in accounting.
- **Priority:** P2 — it affects common quantities. Verified in the app: 3 × $8.35 = $25.04, 6 × $8.35 = $50.09, and 3 × $39.90 = $119.69 (it should be $119.70).
- **Preconditions:** fresh data, empty cart.
- **Steps to reproduce:**
  1. Open `/product/1` (Ceramic mug, $8.35), choose quantity 3, and click **Add to cart**.
  2. Go to **Cart**.
- **Expected result:** line total and total **$25.05** (assumption A2, half-up rounding).
- **Actual result:** **$25.04**. The order and the payment created by checkout are also $25.04.
- **Evidence:** `evidence/BUG-10-rounding.png`, `evidence/capture-ui-output.txt` (lines "BUG-10"), `evidence/api-probe-output.txt` (section "8.35 x 3")
- **Automated test:** `tests/cart-bugs.spec.ts` › `[BUG-10] line totals are rounded to the nearest cent`
- **Root cause in the code (optional):** `app/shared/money.ts`, `lineTotal`: `Math.floor(price * quantity * 100) / 100`. In floating point 8.35 × 3 = 25.049999…, so `floor` loses a cent. It should round, or work in integer cents.

## BUG-11 — Order date is shown in UTC, not Argentina time

- **Source:** found by me (UI + API)
- **Type:** Logic
- **Severity:** Medium: orders placed between 21:00 and 23:59 Argentina time show the next day's date, so date and time contradict each other.
- **Priority:** P3 — no money is lost, but it confuses customers and creates support tickets ("I didn't buy that on the 15th"). The spec requires Argentina time.
- **Preconditions:** fresh data. Order #2 (Ana's) was created at `2026-10-15T02:30:00Z`, which is 14 Oct 2026, 23:30 in Buenos Aires.
- **Steps to reproduce:**
  1. Log in as Ana and open **My orders**.
  2. Open order #2.
- **Expected result:** "Date: 10/14/2026 · 23:30", in the app's `MM/DD/YYYY` format (assumption A6). The list shows 10/14/2026.
- **Actual result:**
  - The detail shows "Date: **10/15/2026** · 23:30". The time is in Argentina time but the date is the UTC date.
  - The **My orders** list also shows 10/15/2026.
- **Evidence:** `evidence/BUG-11-order-date.png`, `evidence/capture-ui-output.txt` (lines "BUG-11"), `evidence/api-probe-output.txt` (section "ana /orders")
- **Automated test:** `tests/cart-bugs.spec.ts` › `[BUG-11] order dates are shown in Argentina time`
- **Root cause in the code (optional):** `app/server/api.ts`, `formatOrderDate`: the time uses `Intl.DateTimeFormat` with `America/Argentina/Buenos_Aires`, but the date comes from `iso.slice(0, 10)`, which is the UTC date.

## BUG-12 — Checkout rejects names and addresses with accents, ñ or º

- **Source:** found by me (UI + API). It depends on assumption A8 in `ANALYSIS.md`.
- **Type:** Logic
- **Severity:** Medium: customers with a common Spanish name or street can't buy, and the message ("Please fill in the shipping details.") doesn't explain why.
- **Priority:** P3 — there is a workaround (typing without accents), but real customers are blocked. If the PO confirms ASCII-only is intended, this becomes a misleading error message.
- **Preconditions:** fresh data. Logged in as Ana, cart with 1 Ceramic mug.
- **Steps to reproduce:**
  1. At checkout, enter name `Ana García Peña`, address `Av. Córdoba 1234, 3º B`, card `4242424242424242`.
  2. Click **Pay**.
- **Expected result:** the order is created.
- **Actual result:**
  - The page shows "Please fill in the shipping details.", and the API returns `400` although both fields are filled in.
  - Through the API, a single accented name or address is enough to get `400`: `Ana García`, `Ana Peña`, `Ana Müller`, `Ana O'Neill`, `Corrientes 1234, 3º B`. `Av. Cordoba 1234` without the accent returns `201`.
- **Evidence:** `evidence/BUG-12-accents-rejected.png`, `evidence/capture-ui-output.txt` (lines "BUG-12"), `evidence/api-probe-output.txt` (section "accented shipping")
- **Automated test:** `tests/checkout.spec.ts` › `[BUG-12] checkout accepts names and addresses with Spanish characters`
- **Root cause in the code (optional):** `app/server/api.ts`, `SAFE_TEXT = /^[A-Za-z0-9 .,#/-]+$/` only allows ASCII letters.

---

## Observations (not reported as bugs)

These were checked in the running app but are not reported as bugs. In each case the spec doesn't say what is expected, the user isn't affected, or the item can't be tested here. Where an assumption decides it, the assumption is named.

- **Existing test `tests/cart.spec.ts`** › "the cart total is calculated correctly" only checks that the total is visible. It passes even with BUG-10. I left it as it is (it belongs to the team), and the value is covered by `[BUG-10] line totals are rounded to the nearest cent`.
- **Cart shared between users on one browser.** After Ana logs out, Bruno logs in and sees Ana's cart and coupon (`evidence/verify-extra-output.txt`). The spec doesn't say whether the cart belongs to the browser or the account. It is a bug if the PO says "per account" (A9, question 10).
- **Sessions never expire.** They live in memory with no time limit (`app/server/api.ts`, `const sessions = new Map()`), and the cookie has no `Max-Age`. A session ends only on logout or a server restart. It is a bug if the PO defines a lifetime (A10, question 11).
- **Losing the session during checkout.** If the cookie disappears before **Pay**, the page shows "You need to log in." while the header still says "Log out (Ana)", and the user isn't redirected to login. The cart is kept and nothing is charged, so the spec rule holds, but the screen contradicts itself (`evidence/session-lost-at-checkout.png`, `evidence/session-ui-probe-output.txt`).
- **Authentication holds.** `POST /api/checkout`, `GET /api/orders`, `GET /api/payments` and `GET /api/me` all return `401 "You need to log in."` and create no payment. Cookies tried: none, an empty `sid`, a random UUID, a valid sid with one extra character, a valid sid with the last character changed, `SID=` in uppercase, the sid of a logged-out session, and `sid=1`. The login cookie is `HttpOnly; SameSite=Lax` (`evidence/session-probe-output.txt`).
- **Invalid coupon codes are rejected consistently** (`evidence/coupon-probe-output.txt`):
  - `POST /api/coupons/validate` returns `404` for an unknown code, an empty code, spaces only, `"FLOCK 10"`, `"FLOCK10X"`, a 5,000-character code, a missing code, `null` and a number.
  - `POST /api/checkout` returns `400` and creates no payment for `["NOPE"]`, `[""]`, `["   "]` and `["FLOCK10","NOPE"]`.
  - In the cart, an unknown code shows "This coupon does not exist.", and **Apply** is disabled when the field has only spaces.
  - Applying a second code without reloading is blocked. The reload case is BUG-08.
  - Minor issues not reported:
    - With an empty code the message reads "Coupon  does not exist." (no code shown).
    - `{"code":["FLOCK10"]}` is accepted as `FLOCK10`.
    - `coupons: "FLOCK10"`, a string instead of a list, is silently ignored and the order is charged in full. Under A12 this would be a bug.
- **Expired, inactive and minimum-purchase coupons can't be tested.** Coupons only have a code and a percent (`app/server/api.ts`, `COUPONS`). See question 2.
- **The discount is applied to the subtotal.** There is no shipping or tax (A1), so "before or after tax or shipping" doesn't apply. A total of $0.00 or less is only possible by stacking coupons (BUG-04).
- **10-unit maximum on the detail page.** Basic T-shirt has 40 in stock, but the quantity selector offers 1 to 10 (`evidence/capture-ui-output.txt`, lines "A11"). This is A11 and question 4.
- **Repeated `productId` on the order detail page.** It can only be created through the API. The page shows it correctly, but the console logs a React "two children with the same key" warning (`OrderDetail.tsx` uses `productId` as the key). It is cosmetic; the real fix is part of BUG-05 (`evidence/stock-probe-output.txt`).
- **Unknown API paths.** An unknown `GET /api/...` path, such as `GET /api/payments/3`, returns `200` with the app's HTML instead of a JSON `404`, because the API router has no 404 handler. No data is exposed. `docs/API.md` doesn't define this case; under A12 it would be a bug (`evidence/access-probe-output.txt`).
- **Category filter in the API.** `?category=home` returns nothing, because the comparison is case-sensitive. The UI always sends the exact category name, so users aren't affected (`evidence/api-probe-output.txt`).
- **Confirmation email:** it can't be checked locally (question 12).
