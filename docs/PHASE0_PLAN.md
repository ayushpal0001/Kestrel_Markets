# Kestrel Markets — Phase 0 plan

Status: approved for build. Last updated: 2026-12-17.

## 1. What we are building

Kestrel Markets is one account, one wallet and one ledger across three product families:

- **A. Prediction markets** — binary, multi-outcome/neg-risk and (later) combinatorial markets with a central order book, oracle resolution and redemption.
- **B. Casino + sportsbook** — provably-fair Originals, provider-backed slots/live casino, and a simulated sportsbook with pre-match/live betting, cash-out and settlement.
- **C. The layer around them** — unified wallet/multi-currency swap, VIP/rakeback/promotions, social/affiliates, responsible gambling, admin/risk, and a public API.

Everything is **simulation-first**. Real money is disabled behind `REAL_MONEY_ENABLED=false` plus per-product and per-country flags, and cannot be enabled until licensing, payment/custody providers, KYC/AML, RNG/RTP certification and legal review are complete. The licence footer reads `NOT LICENSED - SIMULATION` in sim mode.

## 2. Phase 0 purpose

Fix the decisions and the shape before writing product code. Phase 0 produces:

1. This plan (scope, build order, acceptance mapping, risks).
2. The domain model and entities.
3. Architecture Decision Records (ADRs).
4. The API surface.
5. A Phase 1 definition of done that is testable.

## 3. Scope for this build

**In scope (Phase 1 foundation):** monorepo + Turborepo, shared schemas/types, design-system package, ledger package (double-entry, integer micro-units), design tokens, app shell (search, balance, product nav, mobile nav, drawer), simulated wallet with rate-limited refill, hub/home, static/legal pages, ledger persistence and a refill endpoint.

**Explicitly out of scope until their phase:** full order book/matching engine, casino games, sportsbook settlement, admin back office, public API/SDK, on-chain adapters, real payment providers. These are designed in the domain model/ADRs but not built yet.

## 4. Build order

| Phase | Deliverable | Exit test |
|---|---|---|
| 0 | Plan, domain model, ADRs, API surface | Docs reviewed, no contradictions |
| 1 | Monorepo, design system, shell, auth, ledger, sim wallet, hub/home, legal pages | `pnpm build` passes; ledger tests pass; signup shows $10,000; refill is rate-limited |
| 2 | Binary prediction markets, matching engine, order book/charts, ticket, portfolio, admin resolution/redemption | Acceptance 1–2 |
| 3 | Casino Originals (fair package, shared bet panel, Dice/Limbo/Mines/Plinko/Crash), slots/live mock, live bets feed | Acceptance 3 |
| 4 | Sportsbook simulated feeds, bet slip, settlement, cash-out, trader tools | Acceptance 4 |
| 5 | VIP/rakeback/promotions/races, chat, affiliates, provider slots/live | Acceptance 6 |
| 6 | Neg-risk/up-down markets, public API + SDK, embeds, rewards | Acceptance 8 |
| 7 | Admin/risk/compliance, RG, security, i18n, performance, Docker/deploy | Acceptance 5, 7 + hardening |

## 5. Acceptance mapping (current phase)

- Acceptance 1 (signup, banner, $10,000): already exercised by the existing app; Phase 1 keeps it green and adds the shell/refill checks.
- Acceptance 2 (order book, fills, resolution, zero drift): Phase 2. The ledger package must already enforce balanced journals and conservation.
- Acceptance 3 (provably fair, refresh survival): Phase 3.
- Acceptance 4 (accumulator, odds change, cash-out, settlement): Phase 4.
- Acceptance 5 (limits across products, self-exclusion): Phase 7, with the limit model built in Phase 1.
- Acceptance 6 (loyalty/rakeback): Phase 5.
- Acceptance 7 (four-eyes config changes + audit): Phase 7, with audit/four-eyes models in Phase 1.
- Acceptance 8 (public API market-maker bot): Phase 6.

## 6. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Scope creep makes the foundation untestable | Build vertically: ledger package + persistence + endpoint before UI breadth |
| Money precision bugs | Integer micro-units everywhere in new code; floats only in display/formatting |
| Matching-engine determinism | Single-writer per market, append-only journal, snapshot/replay; ADR-008 |
| Provably fair implementation errors | Published test vectors, independent verifier, Monte-Carlo RTP tests |
| Real-money accidentally enabled | Default false; separate env/flag; legal/licensing gate; startup warning |
| Design/brand drift | Tokens in one place; original assets only; no borrowed imagery |
| Deployment host access missing | Local Docker/embedded Postgres; deploy docs remain a blocker until host access exists |

## 7. Phase 1 definition of done

- `pnpm install`, `pnpm build`, ledger unit tests, and a clean `git status` with a commit.
- New account: simulation banner visible, $10,000 Play USD demo wallet, email verification and login work.
- Global search (Cmd/Ctrl+K) searches markets/assets and pages; keyboard navigation and Escape work.
- Header contains product tabs (Markets / Sports / Casino), balance dropdown with currency + fiat-equivalent toggle, Deposit, notifications and profile.
- Mobile bottom nav and a bottom sheet for the trade/bet-slip drawer exist; right drawer (Chat / Live bets / Bet slip) works on desktop and mobile.
- Refill sim balance is rate-limited (cooldown + daily cap) and posts a balanced double-entry journal.
- Ledger package tests cover balanced/unbalanced journals, idempotency, conservation and rounding.
- Legal/simulation pages remain reachable; footer says `NOT LICENSED - SIMULATION`.
- No real-money path is enabled by default.