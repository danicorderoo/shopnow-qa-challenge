# AI usage

## Tools and models

| Tool | What for |
|---|---|
| **Claude Code** (Claude desktop app, Code tab; model Claude Opus 5.5) | The main agent. It read the code and the spec, ran the app, wrote and ran probe scripts and Playwright tests, and drafted `ANALYSIS.md`, `BUGS.md` and this file. |
| **QA kit for Claude Code** (`CLAUDE.md`, `.claude/skills/`, `.claude/hooks/`), prepared before the challenge | It sets the workflow and the golden rule: *never report a bug that wasn't reproduced; if it can't be reproduced, it goes to "observations"*. |
| **Playwright** (`@playwright/test` 1.48.2 from the repo, bundled Chromium) | The regression tests in `tests/`, plus scripts in `evidence/` that reproduce bugs in a real browser and through the API. No other dependency was added. |

### Agent configuration (part of the evidence)
- **`CLAUDE.md`**:
  - Priority by business risk: checkout and payment > cart and prices > stock > auth > catalog.
  - What to look at: calculations, limits, validations, states, basic security.
  - "The challenge statement wins over the kit".
- **Skills**:
  - `explorar-app`: recon of the repo and the running app.
  - `plan-de-pruebas`: test plan.
  - `casos-de-prueba`: test cases.
  - `reporte-de-bug`: report format, plus "reproduce from a clean state before reporting".
  - `test-playwright`: Playwright tests.
  - `uso-de-ia`: this document.
- **Hooks**:
  - `prompt-log.mjs` writes every prompt with a timestamp to `docs/ai-log.md`.
  - `session-start.mjs` adds the elapsed time and the bug count.
  - `guard.mjs` blocks destructive commands and reading `.env`.
- **Why one agent with skills and not several agents:** the work is short and sequential (spec → code → bugs → tests). One agent keeps the context of what was already verified, and the skills keep the format consistent.

## What I delegated to AI

| Stage | What the AI did | What I did | How it was verified |
|---|---|---|---|
| Setup | Merged the template into the repo, ran `npm install`, started the app, summarized the statement in `docs/ENUNCIADO.md` | Pasted the statement; approved the first commit, then creating the public repo and pushing | App answering at `localhost:4321` |
| Spec analysis | Drafted `ANALYSIS.md`: questions ordered by risk, ambiguities, assumptions | Asked for a final pass that groups everything by the rule "I assume X; if the PO confirms Y, this is a bug" and adds what can't be verified locally | Each assumption names the bug or observation it decides (e.g. A8 → BUG-12, A9 → shared cart) |
| Bug hunting | Read `app/` for suspicious business rules, then wrote and ran `evidence/api-probe.mjs` | — | A suspicion became a bug only after the probe or a browser run showed it |
| Deeper checks | Wrote and ran `access-probe`, `session-probe`, `session-ui-probe`, `coupon-probe` and `stock-probe` | **I chose the areas** and asked for each one. Prompts in `docs/ai-log.md`, for example: *"Revisa si GET /api/payments o endpoints de detalle de orden/pago … permiten acceder/modificar recursos de otro usuario"*, *"¿Qué pasa si un carrito tiene dos ítems del mismo producto en líneas separadas …?"* | Output saved next to each script. Results went into BUG-03 / BUG-04 / BUG-05 or into observations |
| Reports | Wrote `BUGS.md` in the template format, with severity, priority and root cause | Asked for checks that file names and test titles match exactly (*"asegúrate de que el nombre del archivo coincida exactamente…"*) | Script that resolves every `evidence/...` path in the docs, and a comparison of every `[BUG-xx]` title in `tests/` with `BUGS.md` |
| Automation | Wrote `tests/checkout.spec.ts` and `tests/cart-bugs.spec.ts` | — | Full suite: **14 new tests fail** for the expected reason, and the 2 existing tests pass |

## What I verified and how

- **No bug from code reading alone.** Reading the code gave a list of suspects. Each one became a bug only after it was reproduced in the running app from fresh data:
  - API bugs with `evidence/api-probe.mjs`.
  - UI bugs with `evidence/capture.mjs` and `evidence/capture-ui.mjs`, with screenshots.
  - BUG-01 end to end: two payments the UI called "failed" ended up as **two approved charges of $129** (`evidence/BUG-01-payments-charged-twice.png`).
- **Each test's failure was read, not only counted.** For example:
  - BUG-10 fails with `Expected "$25.05" / Received "$25.04"`.
  - BUG-11 fails with `Expected "Date: 10/14/2026 · 23:30" / Received "Date: 10/15/2026 · 23:30"`.
  - The three BUG-05 tests fail with `Expected 409 / Received 201`.
- **Details inside the reports were checked too, not only the headlines.** Each statement that first came from the code was run in the app before it stayed in `BUGS.md`:
  - "an approved payment of −$20.35 is recorded" (BUG-02)
  - "10 × BIENVENIDA15 gives −$14.40" (BUG-04)
  - "Bruno sees Ana's cart" (observation)
  - "3 × $39.90 = $119.69 and 6 × $8.35 = $50.09" (BUG-10)
  - "apostrophes and ü are rejected too" (BUG-12)
  - "the double-discounted total is really charged" (BUG-08: order and payment of $21.52)
  - "the detail page stops at 10 units" (A11)
- **The tests must pass once the bug is fixed.** Assertions check the correct business value (exact totals, `400` / `404` / `409`, stock unchanged), not just that something is visible. Where more than one fix is valid, the test accepts all of them: BUG-03 accepts `403` or `404`, and BUG-04 accepts `400` or a single applied coupon.
- **The challenge's test rules were checked with `grep` over `tests/`:**
  - `[BUG-xx]` in every new test name.
  - `resetData` in every `beforeEach`.
  - Only `getByTestId` locators.
  - Only the UI and the documented API; nothing reads `app/`.
  - No `test.fail`, `test.fixme`, `test.skip` or `test.only`.
  - `playwright.config.ts` and `README.md` unchanged.

## What I discarded or corrected from the output, and why

**AI mistakes caught and fixed**
1. **`test.fail` for known bugs.** The kit's `test-playwright` skill says to mark bug tests with `test.fail`. The challenge forbids it, because the tests are also run against the fixed version. The tests are plain and fail today.
2. **First version of the BUG-01 test** (caught on review, before it was run):
   - It began with `expect(checkout-error).toBeHidden()`, which passes immediately because the error only appears after 3 s.
   - A second test polled `/api/payments` expecting "no new payment". That would also pass, because the server records the charge about 1 s *after* the UI shows the error, so the first poll already matched.

   Both were replaced by one test that waits for the real outcome and then requires success and exactly one payment.
3. **Wrong reading in the first run of `stock-probe.mjs`.** In the stale-cart case the script read the stock right after the UI showed the error, so it printed "stock 0" and the previous payment. That suggested nothing was charged. The order was still being processed (BUG-01). The script now waits for the server, and the real result is: charged $258, stock −2.
4. **Evidence that wasn't in the repo.** Several bugs cited "trace from the test" as evidence, but `test-results/` is in `.gitignore`, so it never reaches the repo. Real screenshots were added (`evidence/capture-ui.mjs` → `BUG-03`, `06`, `07`, `08`, `09`, `10`, `11`, `12-*.png`).
5. **Statements stronger than the evidence**, reworded to what was observed:
   - BUG-07 said "reload *or close and reopen the browser*". Only reload was tested, so it now says reload, plus the fact that `localStorage` is `null`.
   - BUG-09 said "both can be paid at checkout". The UI payment wasn't run for that cart, so it now says "the checkout API accepts these quantities (BUG-05)".
6. **Unclear evidence output.** `verify-extra-output.txt` printed `10x 201 43.1 -14.4`, which a reviewer can't connect to the "−$14.40" in the report. The output is now labeled and shows two decimals.
7. **Kit deliverables.** The kit's `docs/BUGS.md`, `docs/AI-USAGE.md`, `docs/TEST-PLAN.md` and `docs/evidence/` were replaced by the paths the statement asks for: `BUGS.md`, `ai/README.md`, `ANALYSIS.md` and `evidence/`.

**Possible false positives: checked, not reported as bugs.** Each one was verified in the app. It stays an observation in `BUGS.md` because the spec doesn't define the expected behavior or the user isn't affected:
- The cart is shared between users on the same browser (A9).
- Sessions never expire (A10).
- When the session is lost during checkout, the screen contradicts itself but nothing is charged.
- Unknown `/api/...` paths return `200` with HTML (A12).
- `coupons` sent as a string is silently ignored (A12).
- The empty-code message reads "Coupon  does not exist.".
- The detail page offers at most 10 units (A11).
- The API's category filter is case-sensitive, but the UI isn't affected.
- A React duplicate-key warning appears for repeated products.

**Checked and found correct (no bug):**
- Authentication with missing, invalid, tampered or logged-out cookies.
- Order and payment lists filtered per user.
- No cancel, refund or edit endpoints exist.
- Invalid or empty coupon codes are rejected.

**Note on "Source: found by me" in `BUGS.md`:** that is the template's wording. It means found during this work: the agent found the 9 bugs that weren't in the user reports, I directed which areas to dig into further, and every bug was verified as described above.

## Evidence and extracts

- **`docs/ai-log.md`**: every prompt sent to the agent, with its time, written by the hook. Examples of the prompts that drove the follow-up checks:
  - *"Autenticación y roles/sesiones: ¿Qué pasa si se consulta POST /api/checkout, GET /api/orders o GET /api/payments sin sesión …?"*
  - *"Cupones inválidos, expirados, inactivos o mínimos de compra … si el total llega a $0.00 o negativo con 100% de descuento"*
- **Extracts of real output** from `evidence/`:
  ```text
  BUG-01 payments after 2 'failed' attempts: [ '#5#5•••• 4242$129.00Approved', '#4#4•••• 4242$129.00Approved', ... ]   (capture-output.txt)
  BUG-04 checkout with 10 x BIENVENIDA15 on a $28.70 cart -> status 201 | discount 43.10 | total -14.40
  stock once the server finishes: -2        (BUG-05, stale cart)
  BUG-11 detail #2: Date: 10/15/2026 · 23:30 (createdAt 2026-10-15T02:30:00Z)
  no cookie                        orders 401 payments 401 me 401 checkout 401 "You need to log in."
  ```
- **`docs/ENUNCIADO.md`**: the agent's summary of the statement, and how it adjusted the kit to it.
- **Git history**: small commits per stage (`docs(analysis)`, `docs(bugs)`, `test(stock)`, `docs(evidence)`, ...).

## Metrics

- **Timeline:**
  - Start 12:21.
  - First complete delivery (analysis, 12 bugs, tests, this file) committed at 12:32.
  - Public repo pushed at 12:40.
  - Follow-up checks and a final consistency pass until about 13:20.
- **Bugs:** 12 (3 critical, 5 high, 4 medium). 3 come from the user reports and 9 weren't reported.
- **Observations:** 13 checked and documented as observations, not bugs.
- **Tests:** 14 new tests, all failing today because of their bug. The 2 existing tests pass.

## What I would do differently

- Save evidence to `evidence/` from the first run. Pointing at Playwright traces (which are git-ignored) had to be corrected later.
- Write the "I assume X; if the PO confirms Y, this is a bug" table before writing the reports, so the reports can cite it from the start.
