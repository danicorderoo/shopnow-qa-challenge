# AI usage

## Tools and models

| Tool | What for |
|---|---|
| **Claude Code** (desktop app, model Claude Opus 5.5) | The main agent. It read the code and spec, wrote `ANALYSIS.md`, ran the app and the probes, wrote `BUGS.md` and the Playwright tests. |
| **Claude Code configuration** (`CLAUDE.md`, `.claude/skills/`, `.claude/hooks/`) | A QA kit I prepared before the challenge. It sets the workflow and the golden rule: *never report a bug that wasn't reproduced*. |
| **Playwright** (`@playwright/test` from the repo, with its bundled Chromium) | Reproducing bugs in a real browser (`evidence/capture.mjs`), checking the API (`evidence/api-probe.mjs`) and running the regression tests. |

### Agent configuration
- `CLAUDE.md`: priorities by business risk (checkout and payment > cart and prices > stock > auth > catalog), what to check (calculations, limits, validations, states, basic security) and the rule "the statement wins over the kit".
- Skills: `explorar-app` (recon), `plan-de-pruebas`, `casos-de-prueba`, `reporte-de-bug` (format plus "reproduce twice, from a clean state" before reporting), `test-playwright`, `uso-de-ia`.
- Hooks:
  - `prompt-log.mjs` writes every prompt with a timestamp to `docs/ai-log.md`.
  - `session-start.mjs` injects elapsed time and the bug count.
  - `guard.mjs` blocks destructive commands and reading `.env`.
- Why a single agent with skills instead of several agents: the challenge is short and sequential (spec → code → bugs → tests). One agent keeps the context (what was already verified) and skills make it follow the same format every time.

## What I delegated to AI

| Stage | What the AI did | What I did | How it was verified |
|---|---|---|---|
| Setup | Imported the template into the repo, `npm install`, started the app | Pasted the statement, approved the first commits | App answering at `localhost:4321` |
| Spec analysis | Drafted `ANALYSIS.md` (questions to the PO ordered by risk, ambiguities, assumptions A1–A10) | — | Each assumption is linked to the bug that depends on it (e.g. BUG-12 → A8) |
| Bug hunting | Read `app/` looking for suspicious business rules, then wrote an API probe script and ran it | — | Each suspicion was only reported after the probe or a browser run showed it (`evidence/*-output.txt`) |
| Reports | Wrote `BUGS.md` in the template's format, with severity, priority and root cause | — | Each bug has a Playwright test that fails today with the observed value |
| Automation | Wrote `tests/checkout.spec.ts` and `tests/cart-bugs.spec.ts` | — | Full suite run: 12 new tests fail for the expected reason; the 2 existing tests pass |

## What I verified and how

- **No bug from code reading alone.** Reading the code produced a list of suspects. Each one became a bug only after it was reproduced in the running app:
  - API bugs with `evidence/api-probe.mjs` (output saved).
  - BUG-01 and BUG-08 in a real browser with screenshots (`evidence/capture.mjs`). BUG-01 was reproduced end to end: two "failed" payments ended up as **two approved charges of $129**.
  - Each test was run and its failure message checked. For example, BUG-10 failed with `Expected "$25.05" / Received "$25.04"`, and BUG-11 with `Expected "10/14/2026" / Received "10/15/2026"`.
- **Claims inside the reports were checked too, not just the headline.** Three statements in the first draft of `BUGS.md` had only been inferred from the code:
  - "a payment of −$20.35 is recorded"
  - "10 × BIENVENIDA15 gives a negative total"
  - "Bruno sees Ana's cart"

  Before committing, they were checked with `evidence/verify-extra.mjs` (output in `evidence/verify-extra-output.txt`). All three held: an *approved* payment of −$20.35, a total of −$14.40, and Bruno sees Ana's cart and coupon.
- **The tests must pass once the bug is fixed.** Assertions check the correct business value (exact totals, status codes 400/404/409, stock unchanged), not just that something is visible. Where the spec allows more than one valid fix, the test accepts all of them: BUG-03 accepts 403 or 404, and BUG-04 accepts a 400 or a single applied coupon.
- **Test rules from the statement were checked by hand:**
  - `[BUG-xx]` in every name.
  - `resetData` in `beforeEach`.
  - Only `data-testid` locators.
  - Only the UI and the documented API (nothing reads `app/`).
  - No `test.fail`, `skip`, `fixme` or `only`.
  - No new dependencies.

## What I discarded or corrected from the output, and why

- **`test.fail` for known bugs** — the kit's `test-playwright` skill says to mark bug tests with `test.fail`. The challenge statement forbids it, because the tests are also run against the fixed version. Discarded: the tests are plain and fail today.
- **First version of the BUG-01 test** — it started with `expect(checkout-error).toBeHidden()`, which passes immediately because the error appears only after 3 s, so it checked nothing. It also had a second test that polled `/api/payments` expecting "no new payment". That would have passed too: the server creates the charge about 1 s *after* the UI shows the error, so the first poll already matched. Both were discarded and replaced by a test that waits for the real outcome (success or error) and then requires success plus exactly one payment.
- **Unverified claims in the first draft of `BUGS.md`** — see above. They were checked, not dropped.
- **Kit deliverables** (`docs/BUGS.md`, `docs/AI-USAGE.md`, `docs/evidence/`) — replaced by the paths the statement asks for (`BUGS.md`, `ai/README.md`, `evidence/`).
- **Things that looked like bugs but weren't reported:**
  - The cart is shared between users on the same browser. It was verified, but the spec doesn't define it, so it is question 7 in `ANALYSIS.md`.
  - Category search is case-sensitive in the API, but the UI isn't affected.

  Both are listed as observations in `BUGS.md`.

## Evidence

- `docs/ai-log.md`: every prompt sent to the agent, with a timestamp (written automatically by a hook).
- `docs/ENUNCIADO.md`: the agent's summary of the statement and of how it adjusted the kit to it.
- Git history: small commits per stage (`docs(analysis)`, `docs(bugs)`, ...).
- `evidence/`: probe scripts, their outputs and screenshots.

## Metrics

- About 15 minutes of agent work, from importing the template to the last commit.
- 12 bugs reported: 3 critical, 5 high, 4 medium. 3 come from the user reports and 9 were found by the agent. All 12 have a failing test.
