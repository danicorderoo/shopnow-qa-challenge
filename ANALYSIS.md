# Spec analysis

Scope: `SPEC.md` (catalog, cart, coupons, checkout, My orders / My payments), checked against `docs/API.md` and the running app. Everything is ordered by business risk: money and payments first, then stock, then personal data, then the rest. Bug IDs refer to `BUGS.md`.

## Questions for the PO (prioritized)

1. **What must happen when the payment processor is slow or the response is lost?** Should the UI wait, show a "payment pending" state, or allow a retry? Must one checkout never be able to charge twice (idempotency)? *Why it matters:* user report 1 and BUG-01. Today the UI gives up after 3 s, says "failed", and the order and charge are still created.
2. **Is "only one coupon per purchase" a rule for the order itself (server), or only for the cart screen?** Is it one code or one discount? Can a customer reuse a coupon in a later purchase? Do coupons expire, have a minimum purchase amount, a usage limit, or an active/inactive flag? *Why it matters:* BUG-04 and BUG-08. Today coupons have only a code and a percent.
3. **When is stock checked, and is it ever reserved?** When a product goes into the cart, at payment, or both? What does the user see if stock runs out between adding and paying? Who gets the last unit if two users pay at the same time? *Why it matters:* BUG-05 and BUG-09.
4. **What quantities are valid?** Whole numbers from 1 up to the stock? Is there a per-purchase maximum? The detail page offers at most 10 units even with 40 in stock. Is that a rule or a UI limit? *Why it matters:* BUG-02 and BUG-09.
5. **How are amounts rounded?** Per line or on the total? Half-up to the cent? Is the discount rounded per coupon or on the total? *Why it matters:* BUG-10.
6. **Is there shipping cost or tax?** The spec mentions neither. Is the total shown at checkout the exact amount charged? Can a total ever be $0.00?
7. **Who can see an order or a payment?** Only its owner? Is there any admin or support role? *Why it matters:* BUG-03.
8. **Which characters are valid in name and address, and how long can they be?** Argentine customers type accents, ñ, ü, º and apostrophes. Is any card check expected beyond "16 digits" (Luhn, expiry date, CVV, cardholder name)? *Why it matters:* BUG-12.
9. **"Dates and times in Argentina time": where, and in which format?** Order list, order detail, payments list (which has no date column today), confirmation email? `DD/MM/YYYY`, as is usual in Argentina, or `MM/DD/YYYY`, which is what the app shows? *Why it matters:* BUG-11.
10. **Is the cart per browser or per account?** If Ana logs out and Bruno logs in on the same computer, should Bruno see Ana's cart and coupon? (He does today.) Is the cart emptied after a successful purchase? Does the coupon persist with the cart?
11. **How long does a session last, and what happens if it ends during checkout?** Today sessions never expire: they end only on logout or a server restart. Should the user be sent to login and back to checkout with the cart kept?
12. **Confirmation email:** what does it contain, and is it sent when the payment is approved or when the order is created? What happens if sending it fails?
13. **Search and filters:** are search and category combined (AND)? Is search case- and accent-insensitive, and does it look at the name only or also the description?
14. **Currency:** "dollars" for an Argentine store. USD or ARS? Which thousands separator?

## Ambiguities found in SPEC.md

| Spec text | What is unclear | Related |
|---|---|---|
| "Users can't buy more than the available stock" | Written only for the detail page. Does it also apply to quick add from the list, to editing the quantity in the cart, and to the server at checkout? | BUG-05, BUG-09 |
| "Change quantities (minimum 1)" | What happens with 0, negative, decimal or empty values: reject, clamp, or remove the line? Is there a maximum? | BUG-02 |
| "Only one per purchase … the current one must be removed first" | Whether the server enforces it, and whether the "removed first" rule survives a reload. | BUG-04, BUG-08 |
| "Codes are case-insensitive" | Spaces around the code? Accented letters? | BUG-06 |
| "The discount is a percentage of the subtotal" | Before or after shipping or tax (neither exists)? Rounding? Can the discount exceed the subtotal? | BUG-04, BUG-10 |
| "The cart persists even if the user closes the browser" | For how long? Per browser or per account? Does the applied coupon persist too? | BUG-07, Q10 |
| "If the user isn't logged in, they must log in before paying" | Can an anonymous user build a cart? After login, do they go back to checkout with the cart intact? What if the session ends during checkout? | Q11 |
| "On confirmation, the payment is processed and the order is created" | In which order? What if one of them fails or times out (payment without order, or order without payment)? | BUG-01 |
| "Totals are shown in dollars with two decimals" | Currency and separators; rounding rule. | BUG-10, Q14 |
| "A logged-in user can see their orders … They can also see their payments" | Which fields? Which payment statuses (approved, declined, refunded)? Are declined attempts listed? Nothing is said about other users' data. | BUG-03 |
| "Dates and times are shown in Argentina time" | Which screens, and which date format. | BUG-11 |
| "Checkout asks for shipping details (name and address) and the card number" | Valid characters, lengths, card validation beyond 16 digits. | BUG-12 |

## Assumptions I make to move forward

The rule used: **"I assume X; if the PO confirms Y, this is a bug."** When an assumption decides whether something is a bug, the last column says which way it goes.

| # | I assume… | If the PO confirms… | Effect |
|---|---|---|---|
| A1 | there is no shipping cost or tax, so the amount charged equals the total shown at checkout. | that shipping or tax exist | missing shipping or tax would be a new bug. Today the discount is taken straight from the subtotal. |
| A2 | amounts are rounded half-up to the cent. | the same | **BUG-10** stands: 3 × $8.35 must be $25.05, not $25.04. If the PO accepts truncation, BUG-10 becomes a question. |
| A3 | "one coupon per purchase" is a business rule that the server must also enforce. | it is only a UI convenience | BUG-04 would drop from High to Medium. **BUG-08** still stands, because it breaks the rule in the UI. |
| A4 | the stock limit applies everywhere: list, detail, cart and checkout. `docs/API.md` documents `409 out of stock`. | the same | **BUG-05** and **BUG-09** stand. |
| A5 | a user can only see their own orders and payments. | the same, or there is no role that allows otherwise | **BUG-03** stands. |
| A6 | "Argentina time" applies to the date as well as the time, and the date format is the one the app already uses (`MM/DD/YYYY`). | the same | **BUG-11** stands: 23:30 on 14 Oct must not show 10/15. If the PO wants `DD/MM/YYYY`, that is an additional change and doesn't affect BUG-11. |
| A7 | a payment the user saw as "failed" must not leave a charge and an order behind. | the same | **BUG-01** stands. |
| A8 | name and address must accept normal Spanish text (á é í ó ú ñ ü º and apostrophes). | ASCII-only is intended | BUG-12 is downgraded to a misleading error message ("Please fill in the shipping details." when the fields *are* filled in). |
| A9 | the cart is per browser (that is how it works today). | it must be per account | Bruno seeing Ana's cart and coupon after she logs out is a bug (currently an observation in `BUGS.md`). |
| A10 | a session that never expires is acceptable for this version. | there is a session lifetime | sessions without expiry are a security bug (observation in `BUGS.md`). |
| A11 | the 10-unit maximum on the detail page is a UI limit, not a business rule. | customers must be able to buy up to the full stock in one step | it is a UI bug: Basic T-shirt has 40 in stock but the selector stops at 10. |
| A12 | the API returns `400 invalid data` for malformed input. | the same | `coupons` sent as a string (ignored silently, charged in full) and unknown `/api/...` paths returning `200` HTML instead of `404` are bugs (observations in `BUGS.md`). |

## What could not be verified in this local environment

- **Confirmation email:** nothing is sent locally, so its content and timing are untested (Q12).
- **The real payment processor:** it is simulated. A card is approved unless it ends in `0000`, and orders over $100 take 4 s. Real declines, 3-D Secure, refunds and chargebacks are untested.
- **Coupon expiry, minimum purchase, usage limits and active flag:** these don't exist in the app data, so they can't be tested (Q2).
- **Truly simultaneous purchases of the last unit** (a race between two checkouts): not tested. Only sequential orders and a stale cart were tested (BUG-05).
- **"Closes the browser":** cart persistence was checked with page reloads, not by closing a real browser. The cart lives in `localStorage`, so it behaves the same.
- **Session expiry:** there is no expiry mechanism to trigger. A lost session was simulated by clearing cookies (observation in `BUGS.md`).
- **Other browsers and devices** (Firefox, Safari, mobile): only Chromium was used.
- **Currency, taxes and invoicing rules for Argentina:** out of scope for a local app.

## Notes on existing tests

- `tests/cart.spec.ts` › "the cart total is calculated correctly" checks only that the total is **visible**, not its value. It passes even with BUG-10, so it gives false confidence. I left it as it is (it belongs to the team) and covered the value in `[BUG-10] line totals are rounded to the nearest cent`.
- `tests/login.spec.ts` › "[EXAMPLE] a test user can log in" is a valid happy-path example.
