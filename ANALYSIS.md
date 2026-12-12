# Spec analysis

Scope: `SPEC.md` (cart and checkout). Questions are ordered by business risk: money and payments first, then stock, then the rest.

## Questions for the PO (prioritized)

1. **What happens when the payment processor is slow or the browser loses the response?** Should the UI wait, show a "pending" state, or let the user retry? Is there an idempotency rule, so that one checkout can never charge twice? (User report 1 points to this.)
2. **Is the coupon rule "one per purchase" enforced only in the UI or also when the order is created?** Is it one coupon *code* per order, or one discount? Can the same coupon be used again in a later purchase by the same user? Do coupons expire, have a minimum amount, or a usage limit?
3. **Is stock reserved when a product goes into the cart, or only checked at payment?** What should the user see if stock runs out between adding to the cart and paying? Who wins when two users buy the last unit at the same time?
4. **How must line totals and the discount be rounded?** The spec only says "two decimals". I assume normal half-up rounding on each line, the discount calculated on the subtotal, and the total = subtotal − discount.
5. **Is there shipping cost or tax?** The spec never mentions either. The total shown at checkout is assumed to be the final amount charged.
6. **Which characters are valid in name and address?** Real customers in Argentina type accents and ñ ("Ana García", "Av. Córdoba 1234", "Peña"), apostrophes and ordinal symbols (º). What are the length limits? Is any card validation expected beyond 16 digits (Luhn, expiry, CVV)? The spec only asks for the number.
7. **Should the cart persist per browser or per user account?** If Ana logs out and Bruno logs in on the same computer, should Bruno see Ana's cart? After a successful purchase, is the cart emptied?
8. **What does "dates and times in Argentina time" cover?** The order list, the order detail, the payments list (which today has no date column), the confirmation email? Which date format: `DD/MM/YYYY` (local) or `MM/DD/YYYY`?
9. **Confirmation email:** what does it contain, and is it sent when the payment is approved or when the order is created? It can't be verified in this local environment.
10. **Is there a maximum quantity per product per purchase?** The detail page offers at most 10 units even when there is more stock. Is that a business rule or a UI limit?
11. **Are search and category filter combined (AND)?** Is search case- and accent-insensitive? Does it search only the name, or the description too?
12. **How long does a session last, and what happens if it expires during checkout?** Today sessions never expire (they end only on logout or a server restart). Should the user be sent to login and back to checkout with the cart kept?

## Ambiguities found

- "Users can't buy more than the available stock" is written only for the detail page. It doesn't say whether this also applies to quick add from the list, to editing quantities in the cart, and to the server at checkout.
- "Change quantities (minimum 1)": it doesn't say what happens with 0, negative, decimal or empty values (reject, clamp, or remove the line).
- "The discount is a percentage of the subtotal": subtotal before or after shipping or tax (neither is defined); rounding rule not defined.
- "Codes are case-insensitive": does that include spaces around the code?
- "The cart persists even if the user closes the browser": it doesn't say for how long, or whether the applied coupon persists too.
- "The payment is processed and the order is created": it doesn't say in what order, or what happens if one of them fails (order without payment, or payment without order).
- "Totals are shown in dollars with two decimals": currency for an Argentine store (USD vs ARS)? Thousands separator?
- "They can also see their payments": it doesn't say which fields. Status values (approved, declined, refunded?)? Are declined payment attempts shown?
- "If the user isn't logged in, they must log in before paying": can an anonymous user build a cart? After login, are they sent back to checkout with the cart intact?
- Nothing is said about a user's access to someone else's orders or payments. I assume it is forbidden (basic security, not optional).

## Assumptions I make to move forward

| # | Assumption | If the PO says otherwise |
|---|---|---|
| A1 | No shipping cost or tax. Amount charged = total shown at checkout. | Totals tests change; no bug reported about this. |
| A2 | Rounding is half-up to the cent for each line and for the discount. | The rounding bug would be a question, not a bug. |
| A3 | "One coupon per purchase" is a business rule and must hold on the server too, not only in the UI. | The API part of the coupon bug would be downgraded. |
| A4 | The stock limit applies everywhere (list, detail, cart, checkout API). The checkout API documents `409 out of stock`. | — |
| A5 | A user can only see their own orders and payments. | — |
| A6 | "Argentina time" applies to the date *and* the time of an order. | — |
| A7 | A payment the user saw as failed must not leave a charge and an order behind. If the result is uncertain, the UI must not say "failed". | — |
| A8 | Shipping name and address accept common Spanish characters (á, é, í, ó, ú, ñ, ü, º, '). | The validation bug becomes a question to the PO. |
| A9 | The cart is per browser (localStorage), not per account, because that is how the app behaves and the spec doesn't say otherwise. | — |
| A10 | The confirmation email can't be verified locally; it is out of scope. | — |

## Notes on existing tests

- `tests/cart.spec.ts` › "the cart total is calculated correctly" only checks that the total is **visible**, not its value. It passes even when the total is wrong. It gives false confidence.
- `tests/login.spec.ts` is a valid example (happy path of login).
