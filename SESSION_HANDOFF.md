# Kestrel Markets — session handoff

Read this first if resuming. Last updated: 2026-12-15.

## What this project is

Kestrel Markets is a simulation-first trading platform: Next.js 15 App Router + TypeScript + Tailwind web app, NestJS 11 API, PostgreSQL, TradingView-style canvas chart, demo wallet, one-click UP/DOWN short-expiry trades with server-side settlement. Real money must remain off by default and behind licensing, KYC/AML, payment-provider and legal review.

## Current state

- Working dir: `C:/Users/user/kestrel` (pnpm workspace: `apps/web`, `apps/api`).
- Git repo initialized, clean tree, HEAD `47dfbc6` ("Save handoff: repo pushed, deployment paused"). Remote `origin` = https://github.com/ayushpal0001/Kestrel_Markets.git, main pushed; no host/CLI access (no Vercel/Railway/Fly login). Build passes; local API smoke test OK with real money off.
- API and web builds pass (`pnpm build` via `scripts/build.mjs`; API via `pnpm --filter api build`).
- API base `http://127.0.0.1:4000/api`; web `http://localhost:3000`. API binds `PORT` (default 4000) on `0.0.0.0`.
- Local embedded PostgreSQL 19 on `127.0.0.1:5433` (role `kestrel`); data under `~/.kestrel-pg/data`. Seeded 46 assets, 3 demo users, 3 admins, content/tournaments. Seed dev credentials are in `apps/api/prisma/seed.ts` — do not echo them.
- `/api/health` returns `realMoneyEnabled:false`, `demoBalance:10000`, `simulatedPrices:true`.
- Acceptance path verified through the real API: register 201 with $10,000 demo wallet; $10 UP / 30s / EUR/USD settles WIN with payout 17.8, wallet 10007.8; separate 6s trade settles LOSS with payout 0, wallet 9990. Ledger entries are written.
- `/en`, `/en/terminal`, `/en/account`, `/en/assets`, `/en/signup`, `/en/login` return 200.
- Production readiness patches in place: `COOKIE_SAME_SITE` (lax/none/strict), `trust proxy`, `PORT` support. API was rebuilt after these but the running dev process may still be on the old build; restart if testing.

## Remaining real-money work (not built)

- Cashier: deposits/withdrawals, provider adapter, webhooks, idempotency, reconciliation, fees/limits/statements.
- KYC/AML: document upload/verification, status gating, admin review, expiry/refresh, audit.
- Admin: RBAC, review queues, balance adjustments with reason, freeze/close, payout approval, audit viewer.
- Durable settlement: BullMQ/Redis instead of the in-process 2s sweeper; idempotent workers, retries, dead-letter, multi-instance safety.
- Crypto gateway integration: provider account, test credentials, webhook secret, addresses/confirmations, sweeps/custody, refunds/reconciliation.
- Ops: backups/restore drills, monitoring/alerting, rate limiting/WAF, secret rotation, incident response, pen test.

## Decisions

- Demo/staging deploy is possible now; real-money deploy is not.
- Hosting chosen by user: Vercel for web; Railway, Render or Fly for API; managed PostgreSQL.
- Payment chosen by user: crypto payment gateway.
- User said licensing/legal sign-off is ready; KYC provider/approach still needs confirmation.
- User wants to be asked before payment platforms are connected; keep real money off until credentials are in the platform secret manager, never chat.

## Handoff docs

- `DEPLOY.md` — Vercel + Railway/Render/Fly setup, env vars, smoke tests, rollback.
- `REAL_MONEY_READINESS.md` — blockers, staged enablement plan, crypto gateway requirements, legal notes.

## Paused state (2026-12-15)

- Repo pushed and clean (47dfbc6). Build passes; local API smoke test OK with real money off.
- Deployment not started: no Vercel/Railway/Fly access. User asked to save and return.

## Next steps

1. Resume: `git status`, read `DEPLOY.md`/`REAL_MONEY_READINESS.md`. Remote is set and main is pushed; host/CLI access is the only missing piece — or continue building cashier/KYC/admin locally.
2. Connect Vercel (`apps/web`) and Railway/Render/Fly API; deploy with `REAL_MONEY_ENABLED=false`.
3. Ask which crypto gateway (Coinbase Commerce, NowPayments, BTCPay, Crypto.com Pay, other) and have the user connect test credentials/webhook in the platform secret manager.
4. Build cashier → KYC → admin → durable settlement, test in test mode, then staged enablement.
5. Optional cleanup: remove `[settle]` debug logs in `apps/api/src/trading/trading.service.ts` and the unused `Meta` import in `apps/web/src/lib/api.ts` if still present; add automated/API tests and Playwright.

## Build/run

```bash
pnpm install
pnpm --filter api exec tsx scripts/postgres.ts start
pnpm --filter api prisma:migrate
pnpm --filter api prisma:seed
pnpm build
node apps/api/dist/main.js
pnpm --filter web dev
```

Do not use `pnpm --dir`/`pnpm --filter` for builds in this Windows shell; use `scripts/build.mjs` or absolute `.bin` paths. `pnpm db:start` fails with `Access is denied.`; run `pnpm exec tsx scripts/postgres.ts start` from `apps/api`.