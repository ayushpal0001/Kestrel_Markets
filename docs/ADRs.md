# Architecture Decision Records — Kestrel Markets

Status key: Accepted / Proposed / Superseded. All decisions are simulation-first.

## ADR-001 — Simulation-first with a hard real-money gate
**Decision:** Every default path uses virtual funds, simulated feeds and sandbox providers. Real money requires `REAL_MONEY_ENABLED=true` plus per-product and per-country flags, and a separate deployment/environment with licensing, providers, KYC/AML, certification and legal sign-off.
**Why:** Prevents accidental real-money exposure and lets the product be validated safely.
**Consequences:** The UI always shows `SIMULATION - no real money`; the licence footer reads `NOT LICENSED - SIMULATION`; real adapters are stubs behind feature flags.

## ADR-002 — pnpm + Turborepo monorepo
**Decision:** pnpm workspaces with Turborepo task orchestration; apps (`web`, `admin`, `api`, `engine`, `worker`) and packages (`ui`, `shared`, `ledger`, `fair`, `market-math`, `sdk`).
**Why:** Shared types/schemas, independent build caching, and clear boundaries for the matching engine and workers.
**Consequences:** Build scripts must be task-aware; package contracts are versioned internally; no cross-app runtime coupling beyond HTTP/WebSocket/queue.

## ADR-003 — NestJS modular monolith now, separate matching engine later
**Decision:** v1 API is a NestJS modular monolith (auth, users, trading, casino, sportsbook, wallet, admin). The matching engine is a separate service with a stable internal API/queue, starting with one writer per market.
**Why:** Ship the platform quickly without sacrificing the determinism/performance needs of the engine.
**Consequences:** Trading APIs expose a engine client; engine owns the book and emits fills; API persists the journal and settles.

## ADR-004 — Integer micro-units and double-entry ledger
**Decision:** New money is integer micro-units (BigInt) in PostgreSQL `BIGINT`; never floating point. Every balance change is a balanced journal with at least two postings per currency. A single `Wager` abstraction covers market/casino/sports bets and feeds loyalty/activity.
**Why:** Exact accounting, auditability, reconciliation, and a single source of truth for balances.
**Consequences:** Conversion/rounding rules are explicit; display formats from micros; legacy decimal demo rows are migrated read-only and then replaced; balances are reconciled to postings nightly.

## ADR-005 — Off-chain custodial ledger v1; ChainAdapter for later on-chain
**Decision:** v1 custody is off-chain with a double-entry ledger and internal accounting. A `ChainAdapter` interface exists for deposits/withdrawals (testnet by default) with addresses, confirmations, sweeps, refunds and reconciliation.
**Why:** Avoid smart-contract custody risk before licensing/audit; keep the option to plug in on-chain.
**Consequences:** No user funds are held by contracts in sim; real custody requires a qualified custodian and legal review; reconciliation must cover on-chain vs internal.

## ADR-006 — PostgreSQL + Prisma; Redis/BullMQ for jobs and pub/sub
**Decision:** PostgreSQL is the system of record with Prisma; Redis provides pub/sub, rate limits and later BullMQ queues; the engine uses an append-only event journal plus snapshots.
**Why:** Relational integrity for money/positions, fast feeds, durable background work.
**Consequences:** Migrations are reviewed; outbox/idempotency keys for side effects; workers must be idempotent and multi-instance safe.

## ADR-007 — Socket.IO WebSocket gateway with snapshot + delta
**Decision:** WebSocket feeds carry sequence numbers; clients receive a snapshot then deltas, with gap-fill/reconnect. Order book, trades, prices, live bets and notifications use the same envelope.
**Why:** Correct live data after gaps and predictable scaling.
**Consequences:** Server tracks per-connection/subscription state; clients must resync on gap; sequence numbers are per stream.

## ADR-008 — Deterministic matching engine: single writer per market, price-time priority
**Decision:** One in-memory book per market, single-writer sequencer, price-time priority, complementary set minting/merging, self-trade prevention, FOK/FAK with slippage caps, post-only, cancel/replace, batch cancel. Append-only journal + snapshot + replay; deterministic replay test.
**Why:** Correct, auditable, reproducible exchange behaviour.
**Consequences:** Markets are serialized for matching; fees are computed server-side; rejects are logged; no client-side price authority.

## ADR-009 — Provably fair: server seed commitment, client seed, nonce, HMAC-SHA256
**Decision:** Outcomes derive from `HMAC_SHA256(serverSeed, nonce||clientSeed)` with a documented per-game derivation; server seed hash is committed before betting; client can rotate seeds; previous server seed is revealed after rotation; a standalone verifier and published test vectors exist.
**Why:** Players can verify outcomes without trusting the server seed.
**Consequences:** Server-authoritative outcomes before animation; seed rotation/reveal rules are immutable; RTP is tested by Monte Carlo; certification is required before real money.

## ADR-010 — Provider adapters and the seamless-wallet pattern
**Decision:** A `GameProvider` interface supports launch/authenticate/balance/debit/credit/rollback/end with idempotent transaction IDs and HMAC signatures. A `MockProvider` ships 6–8 original slots and virtual tables; real aggregator adapters are stubs and disabled.
**Why:** Integrate future live/slot providers without changing game logic or wallet code.
**Consequences:** Every provider call is idempotent; debit/credit must rollback on failure; RTP/provider rules are displayed; real providers require certification and licensing.

## ADR-011 — Auth: argon2, sessions, TOTP, passkeys later
**Decision:** Email/password with argon2id, short-lived access tokens plus rotating refresh sessions, HttpOnly/Secure/SameSite cookies, CSRF, TOTP 2FA, device list, and OAuth (Google first, Apple later). Passkeys via WebAuthn later. SIWE/wallet login is a separate adapter.
**Why:** Strong, practical security with a clear upgrade path.
**Consequences:** Credentials and MFA secrets are encrypted; password changes trigger cooling periods/revocation; 2FA is required for sensitive withdrawals; OAuth accounts must link safely.

## ADR-012 — Four-eyes, immutable audit, RBAC
**Decision:** Sensitive changes (house edge, fees, limits, resolutions, large withdrawals) require four-eyes approval. Audit logs are append-only. Admin RBAC roles map to permissions; support cannot change money without approval.
**Why:** Control fraud and insider risk; provide defensibility.
**Consequences:** Approval workflows, expiry/revocation, audit export, and segregation of duties are mandatory; tests cover bypass attempts.

## ADR-013 — Design system: dark default, light theme, token-based, never colour alone
**Decision:** Tokens: bg #0A0E17, panel #121929, elevated #1A2236, primary violet #7C5CFF, Yes/Win #22C997, No/Loss #F0506E, VIP gold #F5B942. Inter + mono for numbers. Dark default, light theme, WCAG AA, reduced motion, labels/icons for Yes/No.
**Why:** A distinctive, accessible product that stays coherent across products.
**Consequences:** Components consume tokens; charts and status chips include text/icons; contrast is tested; motion respects `prefers-reduced-motion`.

## ADR-014 — i18n architecture, English first, RTL-ready
**Decision:** Next-intl-style routing (`/en`, `/ar`, …), translated dictionaries, RTL dir support, locale-aware formatting, and no hardcoded user-facing strings in new components.
**Why:** Expand to markets/users safely; avoid a rewrite.
**Consequences:** Arabic/RTL must be tested; date/number/currency formatting is locale-aware; legal copy is translated per jurisdiction.

## ADR-015 — PWA, performance budgets, responsive first
**Decision:** Installable PWA (manifest, icons, offline shell for static pages), mobile bottom nav + bottom sheets, LCP < 2.5s on hubs, charts/order book at 60fps, graceful WebSocket reconnect, code splitting for heavy charts.
**Why:** The product is used on mobile and must feel native without compromising data density.
**Consequences:** Service worker updates are controlled; heavy libs are lazy-loaded; budgets fail CI where practical.

## ADR-016 — Feature flags, kill switches and per-product isolation
**Decision:** Feature flags and per-product/global kill switches control availability; a global cancel-only mode halts new entries while keeping settlements/redemptions running.
**Why:** Respond fast to risk/operational issues without deploy.
**Consequences:** Flags are audited; flag changes can require four-eyes; kill switches are testable in staging.

## ADR-017 — Public API with keys, HMAC signing, scopes, OpenAPI + typed SDK
**Decision:** Market data is public; trading requires API keys with scopes, HMAC signatures, rate limits and sandbox keys. OpenAPI docs and a typed SDK ship with a sample market-maker bot.
**Why:** Enable external market makers/integrators without exposing sessions.
**Consequences:** Key management/rotation, replay protection (nonce/timestamp), per-scope limits, and clear error codes.

## ADR-018 — Test strategy: property/unit, provably-fair vectors, RTP Monte Carlo, Playwright, k6
**Decision:** Ledger invariants and matching-engine properties; fair test vectors; per-game RTP Monte Carlo; sports settlement/cash-out math; promo wagering; limit enforcement. Playwright for acceptance flows; k6 for 1,000 WS clients, 200 orders/s, 500 casino bets/s.
**Why:** The riskiest failures are money and fairness, not UI polish.
**Consequences:** CI runs unit/property/e2e (where feasible); load tests are staged; deterministic seeds make tests reproducible.