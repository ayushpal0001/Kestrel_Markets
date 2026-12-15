# Kestrel Markets

A simulation-first short-term trading platform: users practise Up/Down trades on forex, crypto, commodities, stocks and indices with a $10,000 demo wallet, while real-money trading stays disabled behind a feature flag.

> Status: Phase 1 (public site, auth, account area) and the Phase 2 core (market simulator, trade placement, server-side settlement, demo terminal) are implemented and verified. Later phases (cashier/KYC, admin back office, tournaments/referrals, support/CMS, hardening) are planned in the build order.

## What works now

- Public marketing site in English (with Arabic/RTL-ready routes): landing, assets & conditions, account types, deposits & withdrawals, education hub, tournaments, affiliate, help, about, contact, terms, privacy, risk disclosure, AML/KYC.
- Auth: signup, login, email verification (dev link), password reset/request, TOTP enrollment/confirm/disable, session list/revoke, profile/settings, demo balance reset.
- Demo wallets: $10,000 virtual USD on signup; ledger entries for every credit/debit; double-entry ledger.
- Market data: server-side geometric Brownian motion simulator for all enabled assets, persisted ticks, candle aggregation from ticks, 500 ms ticks.
- Trading: place trades with server-locked entry price/expiry, stake bounds, idempotency keys, per-account demo wallets, 1 s settlement sweeper with overdue catch-up, ledger-backed settlement (win/tie/loss), trade history.
- Terminal: live chart, asset selector, stake controls, expiry selector, UP/DOWN placement, countdown, open trades, result modal, history with CSV export.
- API validation: zod, JWT access/refresh rotation, TOTP, CSRF double-submit, rate limiting not yet wired (see limitations).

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

## Architecture notes

- The client never decides price, expiry, balance or outcome. `/trades` locks the wallet row, uses the latest persisted tick as entry, writes the trade + debit ledger atomically, and returns the trade.
- Settlement re-reads the open trade, uses the latest tick as settlement price, and conditionally updates `OPEN → SETTLED` before crediting the wallet and writing the payout/refund ledger entry. Idempotency keys are per debit/credit.
- Market ticks are persisted with per-asset sequence numbers; candles are aggregated from ticks by the client/API for chart intervals.
- Real money: `REAL_MONEY_ENABLED=false`; LIVE trades return 403. Demo trading is the default.

## Deliberate limitations (next phases)

- Redis/BullMQ and Socket.IO are not wired yet; settlement uses an in-process sweeper, and the terminal polls. This is fine for single-instance demo deployment, not multi-instance scale.
- Admin back office, KYC upload/review, sandbox cashier/deposit/withdrawal endpoints, tournaments/referral/leaderboard APIs, support tickets and CMS are not implemented yet (some informational pages exist).
- No automated test suite or Playwright e2e yet; verification so far is build + API integration checks.
- Rate limiting, WAF, encrypted PII at rest and a full OWASP review are still to be completed.
- The website is English-first; Arabic routes exist as RTL scaffolding, not full translations.

## License / status

Demonstration build. Kestrel Markets is not a licensed financial institution; no real deposits, withdrawals or profits are possible in this environment.