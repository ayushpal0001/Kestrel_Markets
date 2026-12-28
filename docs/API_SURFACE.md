# API surface (Phase 0 map)

Base: `/api`. Auth cookie session + CSRF for browser mutations. Public market data; trading requires an API key + HMAC for the public API, or a session for the app. All money in integer micro-units in new endpoints; legacy demo endpoints may return decimal strings until the cutover.

## Auth and account
- `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`
- `POST /auth/verify-email`, `POST /auth/resend-verification`, `POST /auth/forgot-password`, `POST /auth/reset-password`
- `POST /auth/mfa/enroll`, `POST /auth/mfa/confirm`, `POST /auth/mfa/disable`, `POST /auth/mfa/verify`
- `GET /auth/csrf` (bootstrap token for cross-origin clients)
- `GET /auth/sessions`, `DELETE /auth/sessions/:id`

### Session cookies and CSRF
- Login/register/MFA/refresh set `kestrel_at` (15m, HttpOnly), `kestrel_rt` (30d, HttpOnly) and `kestrel_csrf` (30d, readable). When the web and API are on different sites they are `Secure; SameSite=None`.
- Auth responses also return `csrfToken` (the `kestrel_csrf` value) because a cross-origin web app cannot read the host-only cookie. Send it as `x-csrf-token` on state-changing requests.
- `GET /auth/csrf` returns the current token from the session cookie; the web app calls it on boot after a page reload.
- A state-changing request is rejected with 403 when the header is missing, or when a cookie is present and does not match the header.
- CSRF-exempt: register, login, refresh, forgot-password, verify-email, resend-verification, reset-password, mfa/verify, google/callback. The token-only endpoints are exempt because the emailed token is the credential.
- `CORS_ORIGINS` must list the exact web origins (comma-separated, no wildcard); `APP_URL` and `API_URL` must be set in production or email/OAuth links point at localhost.
- `GET /users/me`, `PATCH /users/me`, `PATCH /users/me/settings`, `POST /users/me/change-password`
- `GET /users/me/ledger`, `GET /users/me/wallet-ledger`, `GET /users/me/trades`
- `POST /users/demo/reset`, `POST /users/demo/refill` (rate-limited, simulation only)
- `GET /users/me/balances`, `POST /users/me/swap` (simulated), `POST /users/me/tips` (simulated)

## Markets and trading (Phase 2)
- `GET /markets`, `GET /markets/:slug`, `GET /markets/:slug/book`, `GET /markets/:slug/candles`, `GET /markets/:slug/trades`
- `POST /markets/:slug/orders`, `DELETE /orders/:id`, `POST /orders/batch-cancel`
- `GET /portfolio/positions`, `GET /portfolio/orders`, `GET /portfolio/history`
- `POST /markets/:slug/resolve` (admin, four-eyes), `POST /markets/:slug/redeem`
- `GET /events`, `GET /hubs/:slug`, `GET /updown` (recurring markets)

## Casino (Phase 3/5)
- `GET /games`, `GET /games/:slug`, `POST /games/:slug/rounds`, `POST /rounds/:id/bets`
- `POST /games/:slug/auto-bet`, `POST /rounds/:id/auto-bet/stop`
- `GET /provably-fair/verify`, `GET /provably-fair/seed/:roundId`
- `POST /providers/:provider/launch`, `POST /providers/:provider/round` (adapter seam)
- `POST /casino/crash` with `{ bet, autoCashout, clientSeed?, idempotencyKey }` starts a RUNNING round and debits the stake. Response withholds `serverSeed`/`crashPoint`; the nonce is incremented.
- `GET /casino/crash/:id` returns a RUNNING tick (current multiplier, still no seed) or the SETTLED round (seed revealed). If the round's duration has elapsed it settles lazily.
- `GET /casino/crash/:id/stream` (SSE) sends ~100ms ticks and then the SETTLED round. The server settles at the auto cash-out, a manual cash-out, or the bust point; concurrent streams settle once via a row lock.
- `POST /casino/crash/:id/cashout` cash-out a RUNNING round at the current public multiplier (owner-only, idempotent). Pays `floor(bet × multiplier)` and records `result.status = "cashed"` with `cashOutMultiplier`/`cashOutAt`; if the round already busted or the auto target was reached, the normal deterministic settlement runs instead. A repeat returns the settled round with no second journal or wallet movement. Demo hard mode requires 3.30x or better (400 below that).
- 30s in-process sweeper settles RUNNING rounds whose duration has elapsed (orphans when no client is watching).
- `POST /casino/rounds` with `game: "CRASH"` returns 400; use the live endpoint.

## Live tables (Phase 3 polish, 2026-12-24)
- `GET /casino/tables` -> `[{ id, slug, title, kind: "SLOTS" | "LIVE", minBetCents, maxBetCents, rtp, isActive }]`. The catalog rows are upserted on API boot so fresh databases have valid table relations.
- `POST /casino/tables/:tableId/bets` with `{ bet, idempotencyKey }` -> settled `{ id, tableId, bet, payout, multiplier, won, result: { provider, tableKind, reels, payline }, createdAt, idempotent }`. Idempotent per `(userId, idempotencyKey)`; bet bounds 400, unknown table 404. Wallet lock + `CASINO_STAKE`/`CASINO_WIN` journals + progress settlement award in one transaction.
- `GET /casino/tables/:tableId/bets?limit=` -> the user's rounds on one table, newest first.
- `GET /casino/feed?limit=` (max 50) -> recent SETTLED classic and table rounds with `id, kind ("game" | "table"), game, tableSlug, tableTitle, bet, payout, multiplier, won, player` (masked `P-XXXXXX`) and `createdAt`.
- Provider seam: `src/casino/provider/table-provider.ts` (`CasinoTableProvider.listTables()/spin()`) with the bundled `mock-table.provider.ts` (Kestrel Reels, Neon Fortunes, Live Multiplier; 96.00% RTP easy / 89.00% hard). The mock is demo-only; implement the interface for a real supplier.

## Progress (2026-12-23)
- `GET /progress/me` -> `{ level, xp, xpForNext, xpProgress, levelPercent, streakDays, today, checkedInToday, totals, achievements[], dailyGoals[], recent[] }`. `totals` tracks trades settled/won, casino rounds/wins, manual cash-outs, sports bets/wins, check-ins and days rewarded. Achievements expose `title/description/metric/target/xp/progress/unlocked`; daily goals expose the same plus `claimed`; `recent` is the last XP events (`key`, `xp`, `kind`, `createdAt`).
- `POST /progress/check-in` (body ignored) -> 201 with the same payload. Idempotent per local date: a repeat returns the current progress without a second award. Awards 5 XP and increments the streak/daily check-ins.
- Awards are tied to settlements, not placement: 10 XP per settled trade/casino round/sports bet, +5 XP for a win, +5 XP for a manual Crash cash-out, achievement bonuses (50-500), 50 XP per claimed daily goal, and 5 XP per check-in. Opening a trade/round/bet earns 0 XP. All awards are non-blocking: a progress failure logs and leaves the business transaction/result intact.
- `ProgressEvent.key` is unique per `(userId, key)`; check-in/achievement/daily-goal keys are scoped to the user, so one user's check-in or unlock cannot block another. Trade/round/bet keys include their own IDs.
- Schema: `UserProgress` (xp/level/streak/counters), `ProgressEvent` (per-user unique key), `DailyActivity` (per-day per-metric counters). Migrations `20261223053737_add_progress`, `20261223060000_progress_event_keys`, `20261223061000_progress_event_key_index`.

## Sportsbook (Phase 4)
- `GET /sports?sport=&status=&query=&limit=` -> `{ events, sports }`; status accepts `upcoming`, `live`, `finished` or `all`
- `GET /sports/events/:id`
- `POST /sports/bets` with `{ stake, selectionIds, idempotencyKey, note? }`; returns the settled/open bet with selection snapshots
- `GET /sports/bets?status=open|settled|cashed|all` (default `open`)
- `GET /sports/bets/:id`
- `POST /sports/bets/:id/cashout`
- Admin: `POST /admin/sports/events/:id/finish` with `{ homeScore, awayScore, note? }`, `POST /admin/sports/events/:id/abandon` with `{ reason }`
- Settlement is automatic: the 10 s sweeper advances in-play events and settles bets whose events have finished; a bet spanning multiple events settles when the last event finishes.

## Demo hard mode (2026-12-20)
- `GET /casino/config` and `GET /trades/config` -> `{ harshMode, lossRate }` (authenticated).
- Trading `Trade` includes `policy`: `MARKET` or `DEMO_HARSH`. With hard mode on, ~70% of settlements are `LOSS` and ~30% `WIN` in both directions, via a SHA-256 policy on the trade ID; the settlement price is moved to the correct side and the row is marked `DEMO_HARSH`.
- Casino hard mode restricts request params (Dice target, Limbo/Crash cash-out, Mines mines/picks, Plinko risk) but never changes the seed/HMAC derivation. Plinko accepts `risk: "low" | "high"`; high uses the center-only payout table.
- Both modes are forced off when `REAL_MONEY_ENABLED=true`; `DEMO_HARSH_MODE=false` disables them for simulation builds.

## Wallet, rewards, social, affiliates
- `GET /wallet`, `POST /wallet/swap`, `POST /wallet/tips`, `GET /wallet/statement`, `GET /wallet/export.csv`
- `GET /loyalty`, `POST /rakeback/claim`, `GET /tiers`
- `GET /promos`, `POST /promos/redeem`, `GET /promos/:id/wagering`
- `GET /chat/rooms` (rooms, previews, unread counts), `GET /chat/rooms/:slug/messages?limit=&before=`, `POST /chat/rooms/:slug/messages`, `POST /chat/rooms/:slug/read`
- `GET /affiliates/:code` (tracking), `GET /affiliate/dashboard`, `POST /affiliates/clicks`
- `GET /leaderboards`, `GET /feed`, `GET /users/:id/profile`

## Admin (Phase 7)
- `POST /admin/login`, `GET /admin/overview`
- `POST /admin/markets`, `PATCH /admin/markets/:id`, `POST /admin/markets/:id/resolve`, `POST /admin/markets/:id/halt`
- `POST /admin/games`, `PATCH /admin/games/:id`, `POST /admin/providers/:id/config`
- `POST /admin/sports/margins`, `PATCH /admin/sports/markets/:id`
- `POST /admin/four-eyes`, `POST /admin/four-eyes/:id/approve`, `POST /admin/four-eyes/:id/reject`
- `GET /admin/audit`, `GET /admin/risk/cases`, `POST /admin/risk/cases/:id/actions`
- `GET /admin/jurisdictions`, `PATCH /admin/jurisdictions/:code`
- `GET /admin/reconciliation`, `POST /admin/reconciliation/run`

## Public API (Phase 6)
- `GET /public/v1/markets`, `GET /public/v1/markets/:slug`, `GET /public/v1/markets/:slug/book`
- `POST /public/v1/orders` (API key + HMAC), `DELETE /public/v1/orders/:id`
- `GET /public/v1/account/balances`, `GET /public/v1/account/orders`
- `GET /docs` (OpenAPI), `GET /public/v1/health`

## Webhooks / callbacks
- Payment/crypto provider callbacks: signature-verified, idempotent by provider event ID.
- Oracle/feed callbacks: signed, replay-protected, audit-logged.

## Error conventions
- Problem-style JSON (`code`, `message`, `details`), stable error codes, idempotency key replay returns the original response.
- Rate limits: `429` with `Retry-After`; scope by key/session/IP.