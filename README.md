# Kestrel Markets

A simulation-first platform combining prediction markets (UP/DOWN and outcome shares), a sportsbook and a casino in one account and one wallet. Everything runs in simulation by default with a 10,000 Play USD demo wallet, and real money stays disabled behind `REAL_MONEY_ENABLED`.

> Status: Phase 0 (plan), Phase 1 (foundation) and Phase 2 (prediction markets) are implemented and verified. Phase 3 (provably-fair casino: Dice, Limbo, Mines, Plinko, Crash) is built, tested and verified over HTTP and in a real browser. Phase 4 (simulated sportsbook: 153 fixtures, moneyline/handicap/total markets, bet slip, cash-out, settlement) is built, tested and verified over HTTP and in a real browser. Demo hard mode (70% loss calibration for trading and casino) is built and verified. A playful learning layer (mascot, motion, landing game, education quiz, animated terminal) is built and verified. VIP, admin and hardening remain. Real money stays disabled behind `REAL_MONEY_ENABLED`.

## What works now

- Foundation monorepo: `apps/web` (Next.js 15 App Router, TypeScript, Tailwind), `apps/api` (NestJS 11, Prisma, PostgreSQL), plus `packages/ledger` (fixpoint double-entry journal), `packages/shared` (zod schemas/types) and `packages/ui` (Button/Card/Badge/Input primitives, `cn`). Root build uses Turborepo.
- Ledger: integer micro-unit money (1 USD = 1,000,000 micros), idempotent journal posting with unique idempotency keys, balanced postings enforced by the ledger package, account helpers and `assertConserved`. `pnpm --filter @kestrel/ledger test` passes 8/8.
- Demo wallet: signup creates 10,000 Play USD; the API exposes `POST /users/demo/refill` (rate-limited to one refill per 10 minutes per user, idempotent via `Idempotency-Key`) and `GET /users/me/wallet-ledger`, which replays the user's postings and reports `balanceAfter` per entry. Verified with HTTP: refill 201 returns balance 11,000 and a balanced `DEMO_REFILL` journal, a repeat within cooldown returns 429, and the ledger shows the correct postings.
- Design system: dark/light tokens (`--bg #0A0E17`, `--panel #121929`, `--elevated #1A2236`, `--primary #7C5CFF`, up `#22C997`, down `#F0506E`, VIP gold `#F5B942`), Inter + JetBrains Mono, violet logo/icon, PWA manifest with icons, and original UI sounds in `public/audio` used by wallet actions.
- App shell: top bar with logo, product tabs (Markets / Sports / Casino), balance, Deposit, notifications, profile; collapsible left nav; collapsible right drawer (Chat / Live bets / Bet slip); global ⌘K/⌘Ctrl+K search palette with keyboard navigation; mobile bottom nav and bottom-sheet trade ticket/bet slip placeholders; persistent "SIMULATION - no real money" header/footer strips; installable PWA.
- Account area: account overview, wallet & ledger (balances by currency, fiat toggle, refill button with cooldown/rate-limit handling, full ledger history, audit fields), profile/settings, sessions, MFA, password reset, TOTP.
- Demo trading: server-side geometric Brownian motion price simulator, persisted ticks/candles, idempotent trade placement with server-locked entry/expiry, ledger-backed settlement, terminal with chart, UP/DOWN ticket, countdown, open trades, result modal and history with CSV export.

### Phase 0 / Phase 1 files

- `docs/PHASE0_PLAN.md` - short plan, folder structure, domain model, ADR list, risks.
- `docs/ADRs.md` - 18 architecture decision records (monorepo, ledger, auth, simulation-first, real-money gate, etc.).
- `docs/DOMAIN_MODEL.md` - entities, relations, invariants, key flows (signup, refill, trade, settlement, future casino/sports).
- `docs/API_SURFACE.md` - endpoint catalog, auth/CSRF/rate-limit notes and example requests.
- `packages/ledger/src/journal.test.ts` - 8 unit tests: money conversion, balanced journals, unknown accounts, non-opening journals, duplicates, conservation, opening entries, and wallet replay.

- Public marketing site in English (with Arabic/RTL-ready routes): landing, assets & conditions, account types, deposits & withdrawals, education hub, tournaments, affiliate, help, about, contact, terms, privacy, risk disclosure, AML/KYC.
- Auth: signup, login, email verification (dev link), password reset/request, TOTP enrollment/confirm/disable, session list/revoke, profile/settings, demo balance reset.
- Demo wallets: $10,000 virtual USD on signup; ledger entries for every credit/debit; double-entry ledger.
- Market data: server-side geometric Brownian motion simulator for all enabled assets, persisted ticks, candle aggregation from ticks, 500 ms ticks.
- Trading: place trades with server-locked entry price/expiry, stake bounds, idempotency keys, per-account demo wallets, 1 s settlement sweeper with overdue catch-up, ledger-backed settlement (win/tie/loss), trade history.
- Terminal: live chart, asset selector, stake controls, expiry selector, UP/DOWN placement, countdown, open trades, result modal, history with CSV export.
- API validation: zod, JWT access/refresh rotation, TOTP, CSRF double-submit, rate limiting not yet wired (see limitations).

### Phase 2 prediction markets (built, 2026-12-19)

`Market`/`MarketOutcome`/`Order`/`OrderFill` schema, an integer-cent price-time matching engine (`apps/api/src/markets/matching.engine.ts`, 7 unit tests), REST endpoints for listing/reading markets, placing and cancelling orders, positions and fills, admin resolution/cancellation, and a `/en/markets` + `/en/markets/[slug]` UI with a live order book, trade ticket (LIMIT/MARKET, buy/sell), open-order cancel, positions and a 6 s refresh. Seeded with 6 markets; verified over HTTP and in a browser (limit buy locks funds, cancel refunds, resolved market pays out and disables the ticket).

### Phase 3 provably-fair casino (built, 2026-12-19)

`apps/api/src/casino/fair.ts` is a server-authoritative engine: a per-player seed pair commits a SHA-256 server-seed hash, each round derives `HMAC-SHA256(serverSeed, clientSeed + ":" + nonce)`, and the settled round reveals the seed so any client can recompute it. Games: Dice (99% RTP), Limbo (99%), Mines (98%, combinatorial payouts), Plinko (97.34%, 8-row board) and Crash (99%, bust probability `1 - 0.99/m`). Bets move the demo wallet through `CASINO_STAKE`/`CASINO_WIN` ledger rows in one transaction, with idempotency, bet bounds and insufficient-funds rejection. 13 engine tests cover determinism, the HMAC message format, payout formulas, mine combinatorics, Plinko buckets, Crash bust probability and RTP bounds. The web app adds a shared bet panel (amount, half/max/quick amounts, win chance and payout quote), five game views, a provably-fair panel that rehashes the revealed seed and recomputes win/multiplier/payout in the browser, and recent rounds. Verified over HTTP (balance moves, idempotent repeats do not double-debit, every stored round recomputes from its revealed seed) and in a real browser on all five games, including a client-seed reset to nonce zero.

### Phase 4 simulated sportsbook (built, 2026-12-20)

`Sport`/`League`/`SportsEvent`/`SportsMarket`/`SportsSelection`/`SportsBet`/`SportsBetSelection` schema, a deterministic fixture feed of 153 events across nine sports (football, basketball, tennis, cricket, baseball, ice hockey, MMA, esports, American football) with pre-match and in-play moneyline, handicap and total markets, and a 10 s sweeper that advances scores/odds and settles bets whose events have finished. `apps/api/src/sports/sports.engine.ts` holds the pure settlement math: accumulators reprice after pushes, any loss loses the ticket, any void voids it, and cash-out uses the current combined odds with an 8% book margin. Bets debit the demo wallet through a double-entry journal (`SPORTS_BET`); wins post `SPORTS_WIN`, pushes/voids post `SPORTS_REFUND`, and cash-outs post `SPORTS_CASHOUT`. Admin can finish or abandon an event; the sweeper finishes events by duration.

The web page at `/en/sports` is a working sportsbook: sport/status filters and search, live event cards with scores and selectable odds, a bet slip with accumulators and stake presets, open bets with cash-out, and history with results. Verified over HTTP: placement and idempotency, cash-out ($10 at 1.79 -> $17.27), admin-finish settlement (single win $28.60; a two-leg accumulator with a push repriced to $53.70 on its winning 1.79 leg; a loss paid $0), ledger `balanceAfter` matching the wallet, and a browser flow that placed a $10 bet, saw it in My bets, cashed out for $22.14 and read it in History. Seeded with `prisma:seed:sports` (also called by `prisma:seed` on a fresh database); `--reset` rebuilds fixtures.

### Demo hard mode (70% loss calibration, built 2026-12-20)

Simulation builds default to `DEMO_HARSH_MODE=true` with `DEMO_LOSS_RATE=0.70`; real-money builds force it off. Trading settlements use a deterministic SHA-256 policy per trade: ~70% settle as LOSS and ~30% as WIN in both directions, with the settlement price moved 0.05% to the correct side and the trade marked `DEMO_HARSH` in the history/CSV. This is a labeled demo policy, not market-derived data, and is disabled when `REAL_MONEY_ENABLED=true`.

Casino hard mode leaves the provably-fair seeds and HMAC derivation untouched; it restricts the player-facing settings so win chance is at most ~30%: Dice Under target <=30 / Over >=70, Limbo and Crash auto-cash-out >=3.30x, Mines 8+ mines and 3+ picks (8/3 wins 29.57%), and Plinko high risk (center bucket only, ~72.7% loss). The UI defaults to those values and shows a banner; `/casino/config` and `/trades/config` expose the mode. A Mines engine fix makes the revealed cell sample independent of the mine layout, so picks below the mine count can now be safe (previously such rounds always lost); rounds placed before this fix with picks < mines may verify differently. Verified with 37 API tests, a 40-trade sample of 28 losses / 12 wins, 60 hard Dice rounds, and browser flows on all five casino games plus the terminal. Disable with `DEMO_HARSH_MODE=false` (restart the API and reload the web app).

### Momentum progression (built 2026-12-23)

XP, levels, daily streaks, check-ins, 14 achievements and 3 daily goals run across the terminal, casino and sportsbook. Settlements earn XP (10 base, +5 win, +5 manual Crash cash-out); achievements pay 50-500; daily goals pay 50 on completion; a check-in pays 5. Placement alone earns nothing. The API exposes `GET /progress/me` and `POST /progress/check-in`; the web app adds a persistent header XP/streak widget and a `/en/progress` (and `/ar/progress`) dashboard with the daily challenge, achievements, lifetime stats, recent XP feed and a check-in button. The progress e2e (`apps/api/scripts/e2e-progress.ts`) passes 36/36, including replay/idempotency checks for trades, casino rounds and sports bets. Real money remains disabled; demo hard mode is unchanged.

### Playful demo & learning mode (2026-12-20)

A light animation/learning layer sits on top of the existing demo, aimed at younger users without changing settlement, payouts or risk:

- Global floating background (orbs, grid) plus scroll-triggered reveals, count-ups, a bobbing/blinking mascot, an animated ticker and result pops. `prefers-reduced-motion` and a no-JS fallback keep content visible.
- Landing has a mascot, count-up stats (46 markets, 78% example payout, 30s example expiry, $10,000 demo funds), a "Play a practice round" link to a 50/50 prediction game (Up/Down, points, streak, best, animated practice price, feedback, no money), and hover-lift cards.
- Education has a six-question interactive quiz (payouts, Up/Down, ties, demo accounts, pre-trade checks, settlement source) with progress, correct/incorrect feedback, score and retry; cards reveal/hover.
- Terminal uses animated balance counters and a result-modal pop; the deposit CTA was replaced with "Demo account", and the header/footer no longer push deposits. The terminal remains 18+; the signup form and footer now point under-18s to the guest play-and-learn games (`/#play`), which need no account or real money. No casino loot-box/jackpot gamification was added.
- Verified: web production build, landing has no horizontal overflow (scrollWidth 752 vs viewport 762), the prediction game responds, the education quiz reaches 6/6, and a terminal trade settled with the result modal and balance ($9,970.00 after losses). Local API/web on :4000/:3000.

## Folder structure

```
kestrel/
  package.json                # workspace scripts
  pnpm-workspace.yaml
  apps/
    api/                      # NestJS + Prisma + PostgreSQL
      src/
        auth/                 # register/login/refresh/MFA/password reset/sessions
        users/                # profile, settings, ledger, trades, demo reset
        assets/               # asset catalogue
        trading/
          market.service.ts   # GBM simulator, tick persistence, candle aggregation
          trading.service.ts  # placement, ledger debit, settlement, sweeper
          trading.controller.ts
        demo/                 # demo balances/reset
        common/               # JWT/CSRF/zod guards and decorators
        prisma/               # Prisma service
      prisma/
        schema.prisma         # full data model
        seed.ts               # 46 assets, demo/admin users, content, tournaments
      scripts/postgres.ts     # embedded PostgreSQL lifecycle
    web/                      # Next.js App Router + Tailwind
      src/app/
        [lng]/                # localized pages (landing, auth, account, terminal, legal, content)
        layout.tsx, page.tsx, sitemap.ts, robots.ts, manifest.ts
      src/components/
        ui/                   # local shadcn-style primitives
        auth/, account/, terminal/, assets/, education/, tournaments/, contact/
        layout/, landing/, brand/, content/
      src/lib/                # api client, auth context, types, format, i18n dictionary
```

## Quick start (local, no Docker)

Requirements: Node 20+, pnpm 10+, and the bundled `embedded-postgres` (no system PostgreSQL required).

```bash
pnpm install

# start the embedded PostgreSQL cluster (port 5433, data in ~/.kestrel-pg/data)
pnpm --filter api exec tsx scripts/postgres.ts start

# apply the initial migration and load seed data
pnpm --filter api prisma:migrate
pnpm --filter api prisma:seed

# build and run the API on http://127.0.0.1:4000/api
pnpm --filter api build
node apps/api/dist/main.js

# in another terminal: web on http://localhost:3000
pnpm --filter web dev
```

`pnpm db:start` / `pnpm db:stop` are convenience scripts; on some Windows shells they may need the direct `tsx scripts/postgres.ts start|stop` form.

Environment:

- `apps/api/.env` (copy from `.env.example` if missing): `DATABASE_URL=postgresql://kestrel:kestrel@127.0.0.1:5433/kestrel`, JWT/refresh/MFA secrets, `REAL_MONEY_ENABLED=false`, `SIMULATED_PRICES=true`.
- `apps/web/.env.example`: `NEXT_PUBLIC_API_URL=http://127.0.0.1:4000`.

The API reads `apps/api/.env` via Nest config. The web calls `NEXT_PUBLIC_API_URL` from the browser.

## Deployment

See `DEPLOY.md` for the Vercel (web) + Railway/Render/Fly (API) + managed PostgreSQL setup and smoke tests. See `REAL_MONEY_READINESS.md` for what must exist before `REAL_MONEY_ENABLED=true` (cashier, KYC, admin, webhooks, durable settlement, crypto gateway). The current build is demo/staging-only; real money is off by design.

## Main API endpoints

All under `http://127.0.0.1:4000/api`.

- `GET /health`, `GET /meta`
- `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`
- `POST /auth/mfa/enroll`, `POST /auth/mfa/confirm`, `POST /auth/mfa/disable`, `POST /auth/mfa/verify`
- `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/verify-email`, `POST /auth/resend-verification`
- `GET /auth/sessions`, `DELETE /auth/sessions/:id`
- `GET /users/me`, `PATCH /users/me`, `PATCH /users/me/settings`, `POST /users/me/change-password`
- `GET /users/me/ledger`, `GET /users/me/trades`, `POST /users/demo/reset`
- `GET /assets`, `GET /assets/:symbol`
- `POST /trades`, `GET /trades`, `GET /trades/:id` (authenticated; CSRF header for POST)
- `GET /trading/market/:symbol/ticks`, `GET /trading/market/:symbol/candles` (public; URL-encode `/`, e.g. `EUR%2FUSD`)

Place a trade:

```bash
curl -X POST http://127.0.0.1:4000/api/trades \
  -H 'content-type: application/json' \
  -H "x-csrf-token: $CSRF" \
  -b cookies.txt \
  -d '{"assetId":"...","direction":"UP","stake":10,"expirySeconds":30,"accountType":"DEMO","idempotencyKey":"demo-1"}'
```

Poll `GET /trades` until `status` is `SETTLED`; the sweeper runs every second and also catches overdue trades after a restart.

## Acceptance path used for verification

1. Signup creates a demo wallet with $10,000 and a ledger `BONUS` entry.
2. Login returns access/refresh cookies and a CSRF cookie.
3. A $10 UP trade on EUR/USD with 30s expiry is placed; entry price and expiry are server-side.
4. After expiry the sweeper settles it; a win pays `stake × (1 + payout)` (e.g. $17.80 at 78%), a tie refunds, a loss pays $0.
5. The trade appears in `GET /trades` and the ledger/wallet reflects the result.

Verified example: three demo trades settled (two $5 wins, one $10 win) with payouts $8.90/$8.90/$17.80 and demo balance $10,015.60.

## Referral (demo)

- Every account gets a referral code. Share `/en/signup?ref=CODE` (or paste the code into the signup form).
- The referee's first settled trade credits the referrer's demo wallet with the configured `REFERRAL_REWARD` (default 5 USD virtual) and writes a `REFERRAL_REWARD` ledger entry.
- Rewards are idempotent: one pending reward per referee, and only a PENDING reward is credited once. The dashboard is at `/refer` (`GET /api/referral/me`); code lookup is public at `GET /api/referral/validate/:code`.
- Real-money rewards are disabled: `creditFirstSettlement` refuses to credit when `realMoney` is true.

## Architecture notes

- The client never decides price, expiry, balance or outcome. `/trades` locks the wallet row, uses the latest persisted tick as entry, writes the trade + debit ledger atomically, and returns the trade.
- Settlement re-reads the open trade, uses the latest tick as settlement price, and conditionally updates `OPEN → SETTLED` before crediting the wallet and writing the payout/refund ledger entry. Idempotency keys are per debit/credit.
- Market ticks are persisted with per-asset sequence numbers; candles are aggregated from ticks by the client/API for chart intervals.
- Real money: `REAL_MONEY_ENABLED=false`; LIVE trades return 403. Demo trading is the default.

## Deliberate limitations (next phases)

- Redis/BullMQ and Socket.IO are not wired yet; settlement uses an in-process sweeper, and the terminal polls. This is fine for single-instance demo deployment, not multi-instance scale.
- Admin back office, KYC upload/review, sandbox cashier/deposit/withdrawal endpoints, tournament/leaderboard APIs and affiliate commission payouts are not implemented yet (some informational pages exist; the demo referral dashboard is implemented).
- E2E checks live in `apps/api/scripts` (`e2e-ledger.ts`, `e2e-referral.ts`) and were run over HTTP plus a real browser; there is no Playwright suite yet.
- Casino: Crash is live with an SSE tick stream and server-side settlement; the player can auto cash-out or cash out manually at the current multiplier, and the round busts first. Plinko is fixed at an 8-row board, and auto-bet, the live bets feed, slots and live tables are not built. The lobby only advertises the five shipped games.
- Casino and market bets are posted as double-entry journals and appear in `/users/me/wallet-ledger`; the casino UI also exposes `GET /casino/history` for round-level detail.
- Sportsbook: 153 fixtures, no live bet feed, no admin back-office UI, no partial cash-out, no accumulator correlation rules, and results are simulated by the sweeper or entered by an admin; the web UI shows decimal odds only.
- Rate limiting, WAF, encrypted PII at rest and a full OWASP review are still to be completed.
- The website is English-first; Arabic routes exist as RTL scaffolding, not full translations.

## License / status

Demonstration build. Kestrel Markets is not a licensed financial institution; no real deposits, withdrawals or profits are possible in this environment.