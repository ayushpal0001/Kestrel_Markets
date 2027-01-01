# Kestrel Markets — session handoff

Read this first if resuming. Last updated: 2027-01-01.

## What this project is

Kestrel Markets is a simulation-first platform combining (A) prediction markets with central order books and oracle resolution, (B) a crypto-style casino with provably fair original games, and (C) a sportsbook with simulated feeds, in one account and one wallet. Everything runs in SIMULATION MODE by default: 10,000 Play USD, virtual crypto balances, sandbox gateways, simulated price/odds/results and a mock game provider. Real money is behind `REAL_MONEY_ENABLED` (default false) plus per-product/per-country flags and stays off until licensing, payment/custody providers, KYC/AML and legal review are in place.

## Phase 5 perks — VIP/rakeback, promotions and affiliate commissions (2026-12-27)

Status: built, migrated, seeded, tested and verified over HTTP plus a real browser. Commit `302fc01` on `main` (pushed).

- Schema: `LoyaltyTiers` (Bronze 0.10%, Silver 0.50%, Gold 1.00%, Platinum 2.00% at $0/$1,000/$10,000/$100,000 lifetime turnover), `RakebackAccrual` (per user/period/tier, amount, turnover, rate), `PromoCode` (WALLET_CREDIT/PERCENT/FIXED, value, minDeposit, maxUses/usedCount, expiresAt) and `PromoRedemption` (unique user+code). Referral commissions now live on `ReferralReward` (amount, commissionRate, refereeId, periodStart, status PENDING/PAID, paidAt). Migrations `20261227000000_add_phase5_perks` and `20261227010000_referral_commission_affiliate`; `prisma:seed:perks` seeds promos.
- API: `GET /loyalty/me` (tier, next tier, lifetime turnover, today's accrual/top-up/credited, recent accruals, totals), `POST /promo/redeem` (one redemption per user+code, credits the DEMO wallet with a `PROMO_REDEMPTION` journal, deposit promos rejected), `GET /affiliate/me` (rate 20%, pending/paid/total, one commission per referee/day = 20% of net revenue capped at $100, backfilled from settled rounds and referral rewards); admin `POST /admin/affiliate/pay` (optional referralId, idempotent, credits the affiliate wallet and marks PAID with an `AFFILIATE_PAYMENT` journal, 403 for non-admins).
- Accrual is read-time and idempotent: each `/loyalty/me` ensures the current UTC period, sums settled trade/casino/sports stakes, multiplies by the tier rate, and credits the initial amount (`RAKEBACK_CREDIT`) or the growth delta as a `RAKEBACK_TOPUP` journal under a row lock. Concurrent reads do not double-post.
- Verified: `e2e-perks.ts` 40/40 (tier accrual/top-up math, ledger `balanceAfter == wallet`, promo redemption + duplicate rejection + deposit/expired 400, commission net revenue/cap/idempotent admin payout, affiliate wallet credit, non-admin 403, no double-credit); `e2e-referral.ts` 23/23 still passes; API vitest 41/41; web production build. Browser as the E2E referrer: `/en/loyalty` renders Bronze/0.1%/$0 with the today accrual row; `/en/affiliate/dashboard` shows Paid $100.00 and a PAID commission row; `/en/promotions` renders LUCKY25/WELCOME100/deposit codes, redeeming LUCKY25 credits $25.00 (balance $10,100.00 -> $10,125.00) and decrements uses 500 -> 499.
- Known gaps: no admin promo creator/queue, no real payout rail (admin credits demo wallets), no click/UTM tracking, chat is shipped (see below), and accrual is read-time rather than a background job. Hosting remains deferred and nothing is deployed.

## Security hardening (2026-12-27)

Status: done, committed `88f139a` on `main` (pushed), API build clean, API vitest 41/41, E2Es green after a clean API restart. Real money still off.

Audit findings fixed (auth, payouts, commissions, promos, trading settlement, users):
- Brute force: login throttle 30/15 min per IP plus a server-side failed-login counter (5 failures -> 15-min lock, constant-time dummy argon2 verify); register 30/hour; password reset request 5/hour and reset 30/15 min; admin login 10/15 min. The first admin throttle patch missed the `@nestjs/throttler` import and a `TooManyRequestsException` export; the build caught both.
- Password reset: the token is claimed with a conditional `updateMany` (`usedAt: null`) inside a transaction, so concurrent resets cannot both succeed; the winner revokes all sessions and writes an audit row. Fixed a TS narrowing issue by capturing `targetUserId` before the transaction.
- Authorization: the JWT guard now checks the session user's ACTIVE status on every request, so a suspended/closed account's existing token gets 401 (verified by suspending a test user mid-session).
- Affiliate commissions: daily volume counts only settled rows (`settledAt`), so open positions no longer inflate the commission. Still one commission per referee/day, 20% of net revenue capped at $100, min $0.05, and the admin payout is idempotent.
- Promo redemption: the redemption insert is unique per (user, code) and the promo usage increment is atomic; a concurrent duplicate gets `alreadyRedeemed` and its transaction rolls back the usage increment, so credits/uses are exactly once.
- Rakeback accrual: per-user accrual/top-up is serialized with a row lock on the user, so concurrent `/loyalty/me` calls credit once and return one accrual.
- Referral payout: `creditFirstSettlement` locks the referral code row and uses the unique referral-reward idempotency key; concurrent settlements cannot double-credit.
- Trading settlement: wallet/ledger updates use `increment` plus a `balanceAfter` reconciliation (ledger E2E still passes); resetDemo locks the user/wallet and writes a `DEMO_RESET` journal in the same transaction.
- Seed: seeded promo codes now have `expiresAt` (the seed omitted it, so expired promos stayed redeemable) and used codes are not resurrected.
- CORS/headers: the API only echoes allow-listed origins and sets `Vary: Origin`; the web no longer puts tokens in URLs (the compacted session's web auth fixes were already in the tree).

Verification (after restarting the API so the in-memory throttlers are clean):
- `e2e-perks.ts` 57/57, including new regressions: concurrent promo redemptions (one credit, usedCount 1), concurrent `/loyalty/me` (one accrual, no double credit), an open $100 trade excluded from the commission base, a suspended session returning 401, reset token single-use under concurrency (only the winner's password works), and login/admin login returning 429.
- `e2e-referral.ts` 23/23, `e2e-ledger.ts` exit 0, `e2e-progress.ts` 40/40 (after `prisma/seed-sports.ts --reset`), `e2e-casino-tables.ts` 23/23, API vitest 41/41, API build clean, web signup -> `/en/loyalty` renders the VIP tier/rakeback.
- The E2E throttle checks use a spoofed `X-Forwarded-For` so they don't throttle the suite's real IP. The register/login throttles are in-memory and per IP; repeated full E2E runs from one IP can hit the 30/hour registration limit, so restart the API (or use a unique E2E source IP) before a full run.

Known gaps/notes:
- In-memory throttlers reset on restart and are per instance; a multi-instance deploy needs a shared store (Redis) for global limits. The current deploy is single-instance.
- MFA TOTP replay is mitigated by a 30s last-use cooldown, not a full replay cache; a per-code replay store is a follow-up.
- `apps/api/.env` has `DEV_EMAIL_LINKS=true` for local E2E links (gitignored); production must leave it false (the default).
- The older "Latest state (2026-12-17)" section is historical; this section and the paused state below are current.

## Demo chat rooms (2026-12-28)

Status: built, migrated, seeded, tested and verified over HTTP plus a real browser. Code commit `9c02d1e` on `main` (pushed in a separate docs commit).

- Schema: `ChatRoom` (slug/name/description/tone/`lastSeq`), `ChatMessage` (per-room monotonic `seq`, body, sender, createdAt), `ChatReadState` (userId/roomId/`lastReadSeq`); `User` gains `chatMessages`/`chatReadStates`. Migration `20261228054830_add_chat`.
- API: `GET /chat/rooms` (rooms, previews, unread counts), `GET /chat/rooms/:slug/messages?limit=&before=` (oldest-first, 50 default/100 max, cursor is the oldest message id in the page, `hasMore`), `POST /chat/rooms/:slug/messages` (`{ body }`, trimmed, 1-1000 chars, 30/min per route/IP), `POST /chat/rooms/:slug/read` (marks the room read). Sending increments the room seq in a row-locked transaction and inserts once; unread = `lastSeq - lastReadSeq`. Unknown room 404, blank/over-long body 400, bad cursor 400, anonymous 401.
- Seed: `prisma/seed-chat.ts` exports `seedChat` (rooms upserted; two demo messages per room from alice/marcus, only into empty rooms) and is called by `prisma/seed.ts`; `prisma:seed:chat` runs it standalone. The local dev DB was reset to the 8 seeded messages after the browser check (the send/persistence check ran before that final reset).
- Web: the workspace drawer's Chat tab is a live `ChatPanel` (`apps/web/src/components/layout/chat-panel.tsx`): room chips with unread badges, 3s polling, optimistic send (temp id replaced by the server message), mark-read, auto-scroll, loading/empty/error/retry states, sign-in prompt, and a locale-aware login link. The old static demo messages are gone.
- Verified: `apps/api/scripts/e2e-chat.ts` 104/104 then 113/113 on repeat runs (two users, unread counts, read state, trimmed bodies, 400/404 cases, 5-per-page pagination covering the full history, send throttle 429, anonymous 401). Browser: signup -> dev verification link -> login -> workspace drawer shows 4 rooms, seeded messages and unread badges; sent "Hello from the browser" as You with the composer cleared, persisted after closing/reopening, and switching to Trading cleared its badge and loaded its history. API vitest 41/41, API/web builds clean.
- Known gaps: polling only (no WebSocket/SSE), UI loads the latest 50 with no scrollback pagination, no 1:1 DMs, no moderation/slow mode/reactions/tips, fixed room catalog, no admin chat tooling, in-memory per-instance rate limit (multi-instance needs Redis), and e2e leaves test users/messages in the dev DB when run (delete chat rows and re-run `prisma:seed:chat` to restore the demo content).
- Observed while browser-checking (not chat-related): a freshly signed-in account's terminal hero/header showed $0.00 while `/users/me`, the header after a reload and the wallet page showed the 10,000.00 DEMO wallet. Root cause was not stale auth: `CountUp` animated only from `requestAnimationFrame`, which is paused when the tab is hidden, so the counter sat at its initial 0 while the data was correct. Fixed in `CountUp` (see the next section) and verified with a fresh login in a hidden tab — header and sidebar both render 10,000.00 and the session survives a reload. The API and wallet data were correct all along.
- Remaining real-money work and deployment blockers are unchanged (see below).

## Terminal balance / CountUp hidden-tab fix (2026-12-28)

Status: fixed, built and verified in a real browser. Commit `a927d30` on `main` (pushed on top of `c8b3723`).

- Symptom: after login the terminal header and sidebar showed $0.00 while `/users/me` returned the DEMO wallet at 10,000 and the global header showed 10,000.
- Root cause: not stale auth. `CountUp` advanced only from `requestAnimationFrame`; browsers pause rAF in hidden tabs, so the counter stayed at its initial 0 (the headless check runs a hidden tab). `/users/me` returned DEMO 10000 / LIVE 0 and the terminal's user state held those wallets.
- Fix (`apps/web/src/components/ui/motion.tsx`): `CountUp` now sets the final value immediately when `document.hidden`, and has a `setTimeout` fallback that snaps to the value if the rAF loop never fires (the cleanup clears both). Visible tabs still animate with the same ease-out curve.
- Verified: fresh login in a hidden headless tab -> header and sidebar both render $10,000.00 immediately; `/users/me` 200 with DEMO 10000/LIVE 0; reload keeps the session; web production build passes. API untouched.

## Live Crash (2026-12-22)

Status: built, migrated, tested and verified over HTTP (30/30 E2E) plus a real browser (loss and win paths, verify panel). Commit `20b0212` on `main` (pushed).

- Schema: `CasinoRoundStatus` (`RUNNING`/`SETTLED`) and `CasinoRound.status`, `startedAt`, `crashPoint`, `autoCashout`, `settledAt`; migration `20261222051544_add_live_crash`. Existing rounds keep `SETTLED` and null crash fields.
- API: `POST /casino/crash` with `{ bet, autoCashout, clientSeed?, idempotencyKey }` starts a round, debits the stake, writes the `CASINO_STAKE` journal and increments the seed nonce. `GET /casino/crash/:id` returns a live tick (current multiplier, no seed) for a RUNNING round or the settled round with the seed revealed. `GET /casino/crash/:id/stream` is an SSE stream of ~100ms ticks followed by the final settled round. Settlement is server-side and idempotent: lock the row, recompute `CRASH` from the stored seed triple, pay `floor(bet * autoCashOut)` or 0, credit/write `CASINO_WIN` only on a win. A 30s sweeper settles orphaned RUNNING rounds. `POST /casino/rounds` with `game: "CRASH"` now returns 400 and points to the live endpoint.
- Fairness/leak guards: the server seed and crash point are withheld while RUNNING (`serverSeed: ""`, `crashPoint: null`, running `result` has no crash point); `GET /casino/provably-fair` also blanks the last round's seed while it is running. The final result commits the crash point and the client recomputes it with HMAC-SHA256.
- Timing: round duration is `clamp(5 + 4*log2(crashPoint), 5, 45)` seconds with a linear multiplier curve; the auto cash-out and bust are both evaluated server-side. Fixed a ms-vs-seconds unit bug in the first pass that made `GET /casino/crash/:id` settle every round immediately.
- Web: dedicated `/en/casino/crash` component (`apps/web/src/components/casino/crash-game.tsx`) with a live multiplier, auto cash-out target, bet panel, settlement notice, recent rounds filtered to live rounds, and the shared provably-fair/verify panel. It opens the SSE stream with `fetch` + `ReadableStream` (credentials included) and polls `GET /casino/crash/:id` as a fallback. Reuses `FairPanel`/`HistoryTable` from the generic casino component.
- Fixed `hexToUint32` in `apps/web/src/lib/fair.ts` to use `>>> 0` so the client matches the server's unsigned uint32 (the old signed parse could disagree on hashes with the high bit set). Fixed the win-chance label (was 3000% for a 3.30x target; now 30.00%).
- Verified: API 37/37 vitest, API build, web build; E2E `apps/api/scripts/e2e-crash-live.ts` 30/30 (hidden seed/point while running, tick read, two concurrent streams settle once with one stake and one win journal, idempotent replay does not re-debit, loss path, crash point/payout recomputation from the revealed seed). Browser: $10 at 3.30x busted at 1.28x (balance 8,790.30), then won at 3.30x (+$33.00, balance 8,803.30), history shows `CRASH +33.00`, and "Verify round" returns commitment/outcome verified. Legacy one-shot CRASH rows are filtered out of the live history.
- Known gaps: no manual early cash-out in the legacy one-shot CRASH path (the live endpoint supports it), no live bets feed/slots/live-table seam, and a single-instance in-process sweeper. A running round is rehydrated after a reload now (see the next section). Hosting is still deferred and nothing is deployed.

## Live Crash manual cash-out (2026-12-23)

Status: built, tested and verified over HTTP plus a real browser. Commit `bec017e` on `main` (pushed).

- New endpoint `POST /casino/crash/:id/cashout` (owner-only, idempotent). It locks the round, settles it at the current public multiplier (`crashMultiplierAt` from the committed crash point and elapsed time), pays `floor(betCents * multiplier)`, writes the `CASINO_WIN` journal, and records `result.status = "cashed"` with `cashOutMultiplier`/`cashOutAt`. A repeat returns the settled round with `idempotent: true` and no second journal/wallet movement.
- If the round already busted or the auto target was reached, the normal deterministic settlement runs instead, so the payout is exactly the auto target. Demo hard mode requires 3.30x or better for a manual cash-out (400 below); a multiplier at/below 1.00x is rejected.
- Fairness: the seed/crash point are committed and revealed on settlement. The client verifies a manual cash-out by recomputing the crash point, checking the round had not busted, and checking the multiplier against the public curve at the recorded `cashOutAt` (extended `verifyRound` in `apps/web/src/lib/fair.ts`). Fixed a client payout-floor bug: verification now floors in cents (`Math.floor(Math.round(bet*100)*multiplier)/100`) to match the server, avoiding `10 × 3.43` flooring to 34.29.
- Web: `/en/casino/crash` has a Cash out button while a round is running (disabled in hard mode below 3.30x with a hint), aborts the SSE stream, applies the final round, refreshes balance/history/fair, and shows "Cashed out at Xx · won $Y".
- Verified: API 37/37 vitest, API build, web build; `e2e-crash-live.ts` 46/46 (manual cash-out above the floor, payout = floor(stake × multiplier), crash point/curve recomputation, one stake + one win journal, repeat cash-out idempotent, hard-mode 400 below 3.30x). Browser: rounds busted below 3.30x with the button disabled, then a $10 round cashed at 3.43x for $34.30 with the balance reconciled; "Verify round" returns the success state for the manual cash-out.
- Known gaps: same as live Crash (no manual early cash-out in the legacy one-shot CRASH path, no live bets feed/slots/live-table seam, single-instance sweeper); rehydration after a reload is now covered (see the next section).

## Live Crash rehydration (2027-01-01)

Status: built, tested and verified over HTTP plus a real browser. Commit `93ca994` on `main` (pushed). No schema change.

- New endpoint `GET /casino/crash/current` (owner-only, 404 when there is no RUNNING round) returns the caller's most recent live round through the same `getCrash` view, so a rehydrated round still hides the server seed and crash point and reports the live multiplier.
- Web: `/en/casino/crash` calls it on load once, restores the round id/status/multiplier and shows "Resumed your running round.", then subscribes to the stream; if the round already settled it applies the final result and refreshes balance/history/fair. A 404 is the normal fresh-page case. The effect is registered after `restoreActive` (the first draft had a temporal-dead-zone build error the web build caught).
- Verified: `e2e-crash-live.ts` 50/50 (up from 46/46) including the current-round read with the seed hidden, a live multiplier, and 404 once the round settles; API vitest 41/41; web production build. Browser: started a $10 round with a 1000x auto cash-out, reloaded mid-round at 3.26x, saw the round resume with "Resumed your running round.", watched it continue to 3.58x and bust, with the loss posted and the balance debited.

## Momentum progression (2026-12-23)

Status: built, migrated, tested and verified over HTTP plus a real browser. Local commit `f8f137d` on `main`; pushed (plain `git push` prompts for credentials, `git -c credential.helper=manager push` works).

- Schema: `UserProgress` (xp, level, streakDays, lastActiveDay, counters for trades/casino/sports/manual cash-outs/check-ins/days rewarded), `ProgressEvent` (per-user unique `key`, xp, kind, optional refType/refId), `DailyActivity` (per-user/per-day metric counters). Migrations `20261223053737_add_progress`, `20261223060000_progress_event_keys`, `20261223061000_progress_event_key_index`. The initial single-column `ProgressEvent.key` unique constraint was replaced by a composite `(userId, key)` unique; a leftover unique index on `key` was dropped in a follow-up migration.
- API: `GET /progress/me` and `POST /progress/check-in` in `apps/api/src/progress/` (ProgressModule wired into trading/casino/sports modules). Trading settlement, casino instant/crash settlement and manual cash-out, and sports settlement award through non-blocking `record*Safely` wrappers; placements award 0 XP. Awards: 10 XP per settlement, +5 win, +5 manual cash-out, 50-500 per achievement, 50 per claimed daily goal, 5 per check-in. `addXp` persists xp and derived level in one write; check-in/achievement/daily-goal keys are scoped per user. `e2e-progress.ts` covers check-in idempotency, two trades/trade-day, instant DICE, live Crash, a sports bet (event finished via Prisma for the test), first-trade/first-casino/first-sports/all-products, the level/XP curve, replay safety for all three products, and a manual cash-out that reaches the hard-mode floor: 40/40.
- Web: `ProgressProvider` fetches/refreshes `/progress/me` on auth change, every 20s, on focus/visibility; `ProgressWidget` shows Lvl/XP/streak in the header (xl+); `/en/progress` and `/ar/progress` render the hero, daily challenge, 14 achievements, lifetime stats, recent feed and check-in action. Added Momentum to the command palette and mobile menu. Web production build passes.
- Verified: API e2e 40/40 (run 2026-12-24); ledger e2e and referral e2e 23/23 pass; API vitest 37/37; web build. The 40/40 includes a manual cash-out loop that polls a live round to ≥3.30x, posts `POST /casino/crash/:id/cashout`, and checks the recorded cash-out multiplier, `totals.manualCashouts` and the XP award; a browser logged in, the page renders all sections, check-in produced +5 XP / 1-day streak / "Checked in today" and the header widget showed L1 / XP 5/100 at desktop width.
- Known gaps: the e2e finishes a sports event through Prisma (test-only). No leaderboards, push/notification hooks or admin progress tooling yet. Hosting is still deferred and nothing is deployed.
- Remaining real-money work and deployment blockers are unchanged (see below).

## Phase 3 polish — live tables and slots (2026-12-24)

Status: built, migrated, tested and verified over HTTP plus a real browser. Commits `83ac67e`, `21b98a7`, `e8d508d` on `main`.

- Schema: `CasinoTable` (slug/title/kind `SLOTS`|`LIVE`/bet bounds/RTP/active) and `CasinoTableRound` (bet/payout cents, multiplier, won, result JSON, idempotency key, per-user uniqueness, table and user indexes). Migration `20261224052633_add_casino_tables`. `CasinoService.onModuleInit` upserts the catalog rows so a freshly migrated database always has valid table relations.
- Provider seam: `src/casino/provider/table-provider.ts` (`CasinoTable`, `TableOutcome`, `CasinoTableProvider` with `listTables()`/`spin(tableId, betCents)`) and `mock-table.provider.ts`. Three tables: Kestrel Reels, Neon Fortunes (SLOTS) and Live Multiplier (LIVE), all $1–$10,000. The mock uses weighted CSPRNG distributions whose reels match the paid combination: easy 96.00% RTP, hard (demo hard mode) 89.00%. A real supplier can be dropped in behind the interface without touching wallet/ledger/progress.
- API: `GET /casino/tables`, `POST /casino/tables/:tableId/bets` (`{ bet, idempotencyKey }`, idempotent per user, bet bounds, wallet lock, `CASINO_STAKE`/`CASINO_WIN` journals, progress settlement award), `GET /casino/tables/:tableId/bets`, `GET /casino/feed?limit=` (recent SETTLED classic + table rounds, newest first, masked `P-XXXXXX` labels, capped at 50).
- Web: `/en/casino/live` (new route) renders table cards with bet input/Spin/reels and result, plus a 5-second polling live feed with net P&L and masked labels; the casino lobby has a "New" banner linking to it. Shared types added to `lib/types.ts`. Web production build passes.
- Verified: API vitest 41/41 (4 new provider tests: RTP 0.96/0.89, three tables, valid spins, unknown table); `e2e-casino-tables.ts` 23/23 (list, spin payout floor, idempotent replay no re-payout, wallet delta, bounds 400, unknown table 404, per-table history, feed membership/masking, ledger journals); `e2e-progress.ts` 40/40 and `e2e-ledger.ts` still pass; web build; browser signed in saw 3 tables at 89% RTP and the feed, then spun Kestrel Reels for $10 and won 2x ($20.00) with the feed leading with that round.
- Known gaps: the provider is still the mock (no real supplier integration), tables are single-spin with no auto-play or paginated history, the feed is capped at 50 and polls every 5s, hard-mode RTP is ~89%, and there is no admin table management. Hosting remains deferred; nothing is deployed.

## Phase 2 prediction markets (2026-12-19)

Status: built, migrated, seeded, tested and verified over HTTP plus a real browser. Commit `061f37a` on `main` (not pushed yet).

- Schema: `Market`/`MarketOutcome`/`Order`/`OrderFill`, market enums, `LedgerType.MARKET_ORDER/MARKET_REDEEM/MARKET_REFUND`; migration `20261219060613_add_prediction_markets`.
- Engine: `apps/api/src/markets/matching.engine.ts` (integer cents, price-time priority, market orders, partial fills, resting remainder). 7/7 vitest tests pass.
- API: `GET /markets`, `GET /markets/:slug`, `GET /markets/:slug/my` (auth), `POST /markets/:slug/orders`, `DELETE /orders/:id`, `GET /orders?status=all`, `GET /positions?marketId=`; admin `POST /admin/auth/login` and `POST /admin/markets/:id/resolve|cancel` (`AdminJwtGuard`; `/api/admin/` CSRF-exempt but Bearer admin JWT required).
- Seed: `prisma/seed-markets.ts` (6 markets, `--reset` restores alice 8,420.50 / marcus 12,750.75). Dev credentials live in `prisma/seed.ts` — do not echo.
- Web: `/en/markets` (search/category, cards, demo balance) and `/en/markets/[slug]` (outcomes, top-10 book, tape, open orders with cancel, positions, order ticket with LIMIT/MARKET and buy/sell, idempotency, 6s refresh, disabled when resolved/cancelled). Fixed DEMO wallet lookup: `wallets[0]` is LIVE (0), find `accountType === "DEMO"`.
- Verified: API build, web build, vitest 7/7, `prisma validate`; API E2E (market buy fills, limit rests/cancels, idempotency returns the same order, admin resolve/cancel, positions reprice/settle, `/orders?status=all`); browser E2E as alice: $25 limit buy locks $25 (8,795.50) and cancel refunds to 8,820.50, $20 buy at 30 locks and refunds, resolved market shows payout $200 and disables the ticket.
- Known gaps: new markets UI is English only (i18n is Phase 7); book shows top 10 levels; volume is the sum of fills; ticket balance comes from the auth context (refreshed after actions).
- Running now: API on `:4000` (`node apps/api/dist/main.js`), web prod on `:3000`, embedded Postgres on `:5433`. Rebuild/restart after source edits; the API build fails with EPERM while the API process holds the Prisma DLL — kill it (PID from `netstat -ano` on port 4000), build, restart.
- Pushed `061f37a`, then built Phase 3 casino (`d124ce3`, pushed). Local API on `:4000` and web on `:3000` run the casino build; the Railway API is still the pre-casino deploy.

## Phase 3 casino (2026-12-19)

Status: built, migrated, tested and verified over HTTP plus a real browser. Commit `d124ce3` on `main` (pushed).

- Schema: `CasinoGame` enum, `CasinoSeed` (per-user `serverSeed`, `serverSeedHash`, `clientSeed`, `nonce`), `CasinoRound` (bet/payout cents, multiplier, won, result JSON, clientSeed, nonce, serverSeed + hash, idempotency), and `LedgerType.CASINO_STAKE` / `CASINO_WIN`. Migration `20261219090454_add_casino`.
- Engine: `apps/api/src/casino/fair.ts` — per-player seed pair, `HMAC-SHA256(serverSeed, clientSeed + ":" + nonce)`, integer-cent payouts floored for the house edge, 13 vitest tests (determinism, message format, Dice/Limbo formulas, Mines combinatorics, Plinko buckets, Crash bust probability, RTP bounds).
- API: `POST /casino/rounds`, `GET /casino/history?limit=`, `GET /casino/provably-fair`, wired through `CasinoModule` in `AppModule`. One transaction per round: lock seed + wallet, debit stake, credit payout, write `CASINO_STAKE`/`CASINO_WIN` ledger rows, increment nonce. Idempotent per `(userId, idempotencyKey)`; bet bounds and insufficient funds rejected.
- Web: `/en/casino` lobby (five games, RTP/edge, fairness explanation) and `/en/casino/[game]` with a shared bet panel, per-game controls, result stage (Dice bar, Limbo target, Mines 5x5 grid, Plinko board, Crash point), recent rounds, and a provably-fair panel that rehashes the revealed seed and recomputes win/multiplier/payout in the browser via Web Crypto. `apps/web/src/lib/fair.ts` mirrors the engine and `verifyRound()` checks the seed commitment plus the outcome.
- Verified: API 20/20 tests, API build, web build; HTTP E2E (balance moves, idempotent repeat does not double-debit, 2/2 rounds recompute from revealed seed, client-seed reset to nonce 0, invalid params 400); browser E2E on all five games (bets, balances, verify panel). Fixed a UI bug where an empty client seed was sent and rejected by the DTO — it is now omitted.
- Auto-bet (2026-12-20): the bet panel has an Auto bet toggle, a 5-100 target, Start/Stop and a live `placed/target` progress; each round uses a fresh idempotency key and the loop stops on error or when stopped. Verified in a real browser on dev and prod: 5 Dice rounds placed (nonces 1-5), balance reconciled (+$29.20 for 4 wins/1 loss at $10), and the DB shows the expected rounds.
- Known gaps: Plinko is fixed at 8 rows, no live bets feed/slots/live tables; the Railway API is still the pre-casino deploy. (Crash is live now — see the Live Crash section above. The old `LedgerEntry`-only gap was fixed on 2026-12-20 — see the ledger cutover section below.)

## Phase 3b ledger cutover (2026-12-20)

Status: done, built, tested and verified over HTTP. Commit to be recorded on push.

- All wallet-moving writes now post two-entry `JournalEntry` rows through a new `LedgerService.postJournal(tx, ...)` (user account + `SYSTEM_CLEARING_<ccy>`), instead of the legacy single-entry `LedgerEntry`: casino stake/win, market buy hold/sell fill/refund, cancel/expiry refunds, redeem, trade stake/settlement, signup/OAuth demo bonus, demo reset. `/users/me/ledger` and `/users/me/wallet-ledger` both read journals; `ledgerFeed` computes `balanceAfter` by backing out everything newer from the wallet, so historical rows are correct.
- `apps/api/scripts/backfill-ledger.ts` converts existing `LedgerEntry` rows to journals keyed by the original idempotency key (idempotent; rerun skips). Run once per environment: 70 seeded rows -> 70 journals.
- `apps/api/scripts/e2e-ledger.ts` is the regression harness: register -> refill -> market buy -> casino round (idempotent repeat) -> rest/cancel an order, then asserts the latest ledger `balanceAfter` equals the wallet. `debug-ledger.ts` is a one-off inspector.
- Verified: API 20/20 vitest, API build, web build, and E2E (BONUS +10000, REFILL +1000, MARKET_ORDER -10, CASINO_STAKE -2, CASINO_WIN +3.96, cancel refund +5; final wallet == latest balanceAfter; idempotent casino repeat returns the same round). Browser check as alice: /en/account/wallet lists CASINO_STAKE/CASINO_WIN/MARKET_ORDER/MARKET_REFUND journals with correct balance-after values. Found and fixed along the way: cents-to-micros was 10,000x too large, and the feed seeded from the current balance instead of backing out later entries.
- Commit `1293a15` (pushed to origin/main).
- Known gap: legacy `LedgerEntry` rows are not deleted after backfill (kept as an audit table; reads no longer use them). `closeOpenOrders` now runs inside the caller's transaction; the expiry sweeper also wraps its work in a transaction.

## Phase 4 simulated sportsbook (2026-12-20)

Status: built, migrated, seeded, tested and verified over HTTP plus a real browser. Commit `5c135ad` (pushed to origin/main).

- Schema: `Sport`, `League`, `SportsEvent` (scorePlan JSON, status, scores, duration), `SportsMarket` (kind/line/status), `SportsSelection` (odds/previousOdds/result), `SportsBet` (stake/totalOdds/potentialPayout/status/result/payout/effectiveOdds/cashOut), `SportsBetSelection`. Migration `20261220072151_add_sportsbook`.
- Engine: `apps/api/src/sports/sports.engine.ts` — `settleBet` (accumulator push repricing, any loss loses, any void voids), `cashOutQuote` (current combined odds, 8% book margin), `resolveEventSelections` (2-way/3-way moneyline, handicap, totals, abandoned void). 12 vitest tests.
- API: `GET /sports`, `GET /sports/events/:id`, `POST /sports/bets`, `GET /sports/bets?status=open|settled|cashed|all`, `GET /sports/bets/:id`, `POST /sports/bets/:id/cashout`; admin `POST /admin/sports/events/:id/finish|abandon`. A 10 s sweeper advances in-play events from `scorePlan`, drifts odds, finishes by duration and settles due bets. Multi-event bets settle when the last event finishes.
- Seed: `apps/api/prisma/sports-seed.ts` (9 sports, 17 leagues, 153 events; pre-priced markets; finished events carry resolved selections/markets; live events carry score plans). `prisma:seed:sports` and `prisma:seed` on a fresh DB run it; `--reset` rebuilds.
- Web: `/en/sports` is a working sportsbook (sport/status filters, search, live event cards with scores and odds, bet slip with accumulators/presets, open bets with cash-out, history with results). Verified in a real browser: placed a $10 bet, saw it in My bets, cashed out for $22.14, and read won/lost/pushed/cashed-out bets in History.
- Verified: API 32/32 vitest (12 new engine tests), API build, web build, HTTP E2E (placement/idempotency, cash-out $17.27, admin settlement single win $28.60, accumulator with push -> $53.70 on the 1.79 leg, loss -> $0), ledger `balanceAfter` equals the wallet.
- Known gaps: no live bet feed/admin UI/partial cash-out/correlation rules, 153 fixtures, decimal odds only, results simulated or admin-entered.

## Demo hard mode (70% loss calibration, 2026-12-20)

Status: built, tested and verified in the browser. Commit `7708757` (pushed to origin/main).

- `env.harshMode` defaults on when `REAL_MONEY_ENABLED` is not true; `env.lossRate` defaults 0.70 (clamped 0.50-0.95). `DEMO_HARSH_MODE=false` disables it; real money forces it off.
- Trading: `demoPolicyOutcome(tradeId, lossRate)` uses SHA-256(tradeId) to choose WIN/LOSS, so ~70% of settlements are losses in both directions. `settleOne` moves the settlement price 0.05% to the correct side, stores `policy=DEMO_HARSH`, and writes the policy/market price in the SETTLED event. `/trades/config` exposes the mode; the terminal shows a banner and a Policy column (`demo hard` / `market`).
- Casino: `hard-mode.ts` rejects easy params (Dice win chance >30, Limbo/Crash <3.30x, Mines win chance >29.6%, Plinko low risk). Plinko gains a `risk` param; high uses a center-only 3.56x table (~72.7% loss, ~97.3% RTP). The service normalizes omitted Plinko risk to high in hard mode. `/casino/config` exposes the mode; the casino UI defaults to hard params, shows a banner, and clamps sliders/inputs.
- Mines engine fix: the revealed sample is now an independent shuffle instead of the first `picks` of the mine permutation, so picks < mines can be safe. This changes verification for pre-fix rounds with picks < mines (they were all losses).
- Verified: 37/37 API tests (new hard-mode and trading-policy tests), API/web builds, 40-trade sample 28 LOSS / 12 WIN (70.0%) all `DEMO_HARSH`, 60 hard Dice rounds with ~77% loss (sampling), and browser flows on Dice/Limbo/Mines/Crash/Plinko plus the terminal banner/policy column. Disable with `DEMO_HARSH_MODE=false`, restart the API and reload the web.

## Playful web upgrade (2026-12-20)

Status: built and verified in the browser. Commit `fbb0e00` (pushed to origin/main).

- Added `components/ui/motion.tsx`: `Reveal` (IntersectionObserver, delayed, reduced-motion/no-JS fallbacks), `CountUp` (animates from the previous value, so balances don't reset), `Mascot` (SVG owl/robot with bob/wing/blink/twinkle), `PredictionGame` (50/50 Up/Down practice, points/streak/best, animated price dot, feedback, no money) and `FloatingBackdrop` (fixed orbs/grid).
- Landing: mascot + badges, stats count-up, `Play a practice round` anchor to the game, `Reveal`/hover lifts on steps/features/categories/plans, marquee animation.
- Education: six-question `EducationQuiz` (progress bar, correct/incorrect feedback, score, retry) and reveal/hover on article/video/glossary cards.
- Terminal: `CountUp` balances, `animate-pop` result modal, deposit CTA replaced by "Demo account"; header/footer deposit CTAs removed.
- Age/UX: signup callout and footer link under-18 visitors to the guest `/#play` games; the terminal remains 18+ and real money stays off. No casino jackpot/loot-box gamification was added.
- Verified: `pnpm build` passes; landing scrollWidth 752 vs viewport 762 (no horizontal overflow), prediction game responds, education quiz reaches 6/6, terminal authenticated with Demo balance/Demo account and no header deposit, and a placed trade settled with the result modal ($9,970.00 balance after losses). Local API/web on :4000/:3000.

## Referral program (demo) (2026-12-21)

Status: built, migrated, tested and verified over HTTP plus a real browser. Commit `d5bc032` (pushed to origin/main).

- Schema: `ReferralCode` (per-user unique 8-char code from a 32-char alphabet) and `ReferralReward` (referrer code, referee user `@unique`, amount, status PENDING/CREDITED/FAILED, rewardedAt). Migration `20261220093139_add_referral_earn`.
- API: `POST /auth/register` accepts optional `referralCode` (trimmed/uppercased) and returns `referral: { code, status }` with NONE/PENDING/SELF/INVALID/ALREADY; `GET /referral/me` returns the dashboard (code, rewardAmount, rewards, pendingCount, creditedCount, totalCredited); public `GET /referral/validate/:code`. `ReferralsService.attachSignup` runs inside the signup transaction and creates one PENDING reward per referee; `creditFirstSettlement` runs inside the trade-settlement transaction and credits the referrer's DEMO wallet plus a `REFERRAL_REWARD` journal exactly once (PENDING -> CREDITED, idempotency key `referral-reward-<id>`), returning false when `realMoney` is on.
- Env: `REFERRAL_REWARD` (default `5.00`), documented in `.env.example`.
- Web: `/en/signup?ref=CODE` prefills the code and shows a banner; the form has a referral field and post-signup status messages; `/en/refer` dashboard (code, copy/share link, pending/credited/total, referee rows with status, empty state); header/footer/account links and an affiliate-page shortcut to it.
- Verified: `apps/api/scripts/e2e-referral.ts` 23/23 (pair registration, pending, trade settles as win and as loss, reward credits once, +5.00 journal with balanceAfter == wallet, repeat reads stable, invalid code, second referee); browser E2E: signup with `?ref=` shows banner/prefilled code + PENDING message, email verification, referrer dashboard shows 1 pending, referee first trade settles as a loss, dashboard flips to Credited 1 / $5.00 / header $10,005.00.
- Known gaps: `SELF` is not reachable through public signup (a code belongs to another account by construction); no admin reversal/expiry or click/UTM tracking; rewards are demo-only and never pay out in real money; the reward credits on the referee's first settled trade even when that trade loses (by design: first settlement, not first win).

## Hosting status (2026-12-21)

- Repo is public and builds pass; root `vercel.json` builds `pnpm --filter web build` and points `NEXT_PUBLIC_API_URL` at the old Railway hostname, which now returns a 404/fallback (no service).
- Vercel MCP has team `kestrel` (Hobby) but no GitHub login connection and no linked projects; the personal team needs a scope grant. Railway MCP account sees no workspace/projects, so the API cannot be deployed or redeployed through it either.
- Not deployed yet; nothing is live. Blocked on account scopes: GitHub linked to Vercel (or a manual/file deploy) and Railway workspace access for the API. Next: deploy API (Postgres, migrations, env, demo seed) -> web with the new API URL -> smoke test signup/trade/referral -> custom domain.
- The user deferred hosting to a later session (2026-12-21). No deployment action is pending; do not point anyone at the old Railway URL or claim the site is live.

## Current state (Phase 0 + Phase 1)

- Working dir: `C:/Users/user/kestrel` — pnpm workspace with `apps/web` (Next.js 15 App Router + TS + Tailwind), `apps/api` (NestJS 11 + Prisma + PostgreSQL), and `packages/ledger`, `packages/shared`, `packages/ui`. Turborepo orchestrates `pnpm build`.
- Phase 0 docs: `docs/PHASE0_PLAN.md` (plan, structure, domain, ADR list, risks), `docs/ADRs.md` (12 ADRs), `docs/DOMAIN_MODEL.md` (entities/relations/invariants/flows), `docs/API_SURFACE.md` (endpoint catalog).
- Phase 1 foundation:
  - `packages/ledger`: integer micro-unit money, idempotent journal posting, account helpers, balance aggregation, `assertConserved`; 8/8 vitest tests; `tsc` clean.
  - `packages/shared`: zod money/ID/email/signup schemas; `tsc` clean.
  - `packages/ui`: Button/Card/Badge/Input primitives + `cn`; `tsc` clean.
  - Web design system: dark/light tokens in `globals.css`, Tailwind token mapping, Inter + JetBrains Mono, violet `#7C5CFF` logo/icon, PWA manifest/icons, original UI sounds in `public/audio`.
  - App shell: top bar, product tabs (Markets/Sports/Casino), balance, Deposit, notifications, profile; collapsible left nav; right drawer (Chat/Live bets/Bet slip); global ⌘K/⌘Ctrl+K palette (window keydown, keyboard nav); mobile bottom nav; bottom-sheet placeholders; persistent simulation strips; account menu with refill; wallet & ledger page with balances/fiat toggle/refill/cooldown/rate-limit/ledger history; account overview link to wallet.
  - API: `POST /users/demo/refill` (Idempotency-Key, 10-minute cooldown, 429) and `GET /users/me/wallet-ledger` (replays postings, returns `balanceAfter`), wired into `LedgerModule`. Prisma model `LedgerCashAccount` (enum `LedgerAccount` already existed); migration `20261217051550_add_double_entry_ledger` adds accounts/journal/postings/simRefills/relations.
- Verified: `pnpm --filter @kestrel/ledger test` 8/8; `pnpm build` (turbo: api + web) passes; `pnpm --filter web build` passes; API refill/ledger verified over HTTP (201 balance 11,000; repeat 429; ledger `balanceAfter` correct). Production/API builds pass.
- API `http://127.0.0.1:4000/api`; web `http://localhost:3000` (production build) or `http://localhost:3001` (dev). API binds `PORT` (default 4000) on `0.0.0.0`.
- Local embedded PostgreSQL 19 on `127.0.0.1:5433` (role `kestrel`); data under `~/.kestrel-pg/data`. Seeded assets/users/content. Seed dev credentials are in `apps/api/prisma/seed.ts` — do not echo them.
- `/api/health` returns `realMoneyEnabled:false`, `demoBalance:10000`, `simulatedPrices:true`.
- `/en`, `/en/terminal`, `/en/account`, `/en/assets`, `/en/signup`, `/en/login`, `/en/account/wallet`, `/en/sports`, `/en/casino` return 200 (server-rendered shell; client auth/login is handled by the API session).

## Environment gotchas

- Windows shell: `terminal` runs bash/git-bash, not PowerShell; use POSIX syntax and forward-slash paths for native tools.
- Do not use `pnpm --dir`/`pnpm --filter` for builds in this shell; use `scripts/build.mjs` or absolute `.bin` paths. `pnpm db:start` fails with `Access is denied.`; use `pnpm exec tsx scripts/postgres.ts start` from `apps/api`.
- `apps/web/.next` is build output; mixing `next dev` (3001) and `next start` (3000) with stale `.next` causes chunk 404/`ENOENT ... routes-manifest.json` 500s. Clean `.next` and use one server per port.
- Port conflicts: 3000/3001/4000 often held by orphaned `next dev`/`node` processes. Use `process_manage` to inspect/kill; start API with `CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001,http://127.0.0.1:3001 node apps/api/dist/main.js` when testing dev on 3001.
- Cookies are host-based: use one host consistently (all `localhost` or all `127.0.0.1`). Mixing them yields 401s. The API and web must share the same host for cookies.
- `vision_analyze` was unavailable (model credits) in an earlier session; use DOM/text checks and HTTP.
- Browser automation daemon can time out on heavy multi-step scripts; retry smaller scripts.

## Latest state (2026-12-17)

- HEAD `fdc17d0`, pushed to `origin/main`, working tree clean (`fdc17d0` is docs only; the deployed API is still `952645a`). `0b42798` committed the Phase 1 ledger/wallet/app-shell work; `8ba3016` updated the handoff/README; `f55d259` corrected an ADR count in README; `73d8a68` added csrfToken to auth responses and exempt token-only endpoints; `924db7a` accepts the header token when the cookie is unreadable; `90ca5a0` added `GET /api/auth/csrf` and web bootstrap-on-load; `952645a` returns no CORS headers instead of 500 for foreign origins.
- CSRF fix (cross-origin web app could not read the host-only `kestrel_csrf` cookie, so every POST 403'd): auth responses now return `csrfToken`, `GET /api/auth/csrf` bootstraps it on page load, and the guard falls back to the header token when no cookie exists (still strict when a cookie is present). `verify-email`/`reset-password`/`resend-verification` are exempt because the emailed token is the credential. Railway env now sets `CORS_ORIGINS` (kestrel.markets, www.kestrel.markets, kestrel-markets.vercel.app, localhost dev origins), `APP_URL=https://kestrel.markets`, `API_URL=https://api-production-f2c90e01.up.railway.app`.
- Deployed API: commit `952645a` (Railway `8e040e0c`), health 200. Verified over HTTP: register/login return `csrfToken`; `verify-email` with header only and no cookies 201; authenticated POST with correct header 201, without header 403, wrong header 403; `GET /api/auth/csrf` 200 with cookies; CORS echoes allowed origins and omits ACAO for foreign origins. Web `pnpm build` passes. API typecheck and web typecheck pass.
- Where we left off: CSRF fix is live and verified; the web app is built and committed but not deployed (no Vercel project). Next: connect/deploy the web on Vercel, set `NEXT_PUBLIC_API_URL` to the Railway API, add that origin to `CORS_ORIGINS`, then smoke-test signup -> email verification -> login -> demo trade in a real browser. Test accounts created during verification (fix*, final*, csrf*) are dummy demo users in the Neon DB; harmless, can be ignored.
- Deploy flow: Railway auto-deploy did not pick up new pushes, so use `DEPLOY_SERVICE` with `commit_sha` (full or short SHA) to deploy a specific commit; the manual `DEPLOY_SERVICE` without the SHA deploys the last successful commit. Pushing needs `git -c credential.helper=manager push` (plain push fails with "could not read Username").
- Fixed `walletLedger`: it now computes `balanceAfter` per journal and seeds the running balance from the demo wallet so legacy pre-ledger balance is not lost. Verified over HTTP: register 201, refill 201 balance 11000, ledger `balanceAfter` 11000000000 micros, repeat refill 429.
- `pnpm build` passes (API + web); ledger tests 8/8; `prisma validate` clean.
- Root `build` uses `scripts/build.mjs`, not turbo, because turbo child spawning fails with `Access is denied.` on this Windows shell. Turbo config remains for dev/lint but is not the build path.

## Remaining real-money work (not built)

- Cashier: deposits/withdrawals, provider adapter, webhooks, idempotency, reconciliation, fees/limits/statements.
- KYC/AML: document upload/verification, status gating, admin review, expiry/refresh, audit.
- Admin: RBAC, review queues, balance adjustments with reason, freeze/close, payout approval, audit viewer.
- Durable settlement: BullMQ/Redis instead of the in-process sweeper; idempotent workers, retries, dead-letter, multi-instance safety.
- Crypto gateway integration: provider account, test credentials, webhook secret, addresses/confirmations, sweeps/custody, refunds/reconciliation.
- Ops: backups/restore drills, monitoring/alerting, rate limiting/WAF, secret rotation, incident response, pen test.

## Decisions

- Demo/staging deploy is possible now; real-money deploy is not.
- Hosting chosen by user: Vercel for web; Railway, Render or Fly for API; managed PostgreSQL.
- Payment chosen by user: crypto payment gateway.
- User said licensing/legal sign-off is ready; KYC provider/approach still needs confirmation.
- User wants to be asked before payment platforms are connected; keep real money off until credentials are in the platform secret manager, never chat.
- Product scope is the full two-product-family platform (markets + casino/sportsbook), not just the original Up/DOWN app; this build is a foundation toward it.

## Handoff docs

- `DEPLOY.md` — Vercel + Railway/Render/Fly setup, env vars, smoke tests, rollback.
- `REAL_MONEY_READINESS.md` — blockers, staged enablement plan, crypto gateway requirements, legal notes.
- `README.md` — current Phase 0/1 status, API endpoints, verification and limitations.

## Paused state

- HEAD `93ca994` (live Crash rehydration) on `main`, pushed, with the docs commit for this section on top. Working tree clean. Local API on `:4000`, web prod on `:3000` and embedded Postgres on `:5433` run the current builds including the chat panel, the CountUp fix and crash rehydration; the full E2E suite is green (crash live 50/50, perks 57/57, referral 23/23, ledger exit 0, progress 40/40, tables 23/23, unit 41/41, chat 68/68 on the final run after 104/104 and 113/113 earlier). If port 3000 is held by an orphan, `taskkill /F /PID <pid>` is needed — a plain `kill` on the next-server PID sometimes left the listener (observed 2026-12-28). The DB includes test rows from the E2E runs and the chat was reset to the 8 seeded messages (the browser send check ran before that final reset); harmless. Hosting is deferred by the user to a later session: Vercel has no GitHub link and the Railway MCP account has no workspace access, and the old Railway API hostname is dead (404/fallback). No deploy is pending and the site is not live. Real money off.
- Hosting is deferred by the user to a later session: Vercel has no GitHub link and the Railway MCP account has no workspace access, and the old Railway API hostname is dead (404/fallback). No deploy is pending and the site is not live. Real money off.

## Next steps

1. Deploy demo/staging with `REAL_MONEY_ENABLED=false` when host access is available; real money stays off.
2. Phase 2 is complete (`061f37a`, plus the status-filter fix `8c97bd3`). Use its service/transaction/ledger pattern as the reference.
3. Phase 3 core is complete (`d124ce3`), the ledger cutover is done (Phase 3b), auto-bet is shipped, live Crash is shipped including manual cash-out and reload rehydration (see above), and the live tables/slots polish is shipped (see the Phase 3 polish section above). Remaining Phase 5 work is next.
4. Phase 4 is complete (`20261220072151`, sportsbook UI + API + seed). Use its service/transaction/ledger pattern as the reference.
5. Phase 5 perks (rakeback/promotions/affiliate commissions) is shipped (`302fc01`, see above) and demo chat rooms are shipped (`9c02d1e`, see above); remaining Phase 5 is real payout rails. The demo referral program is already shipped; the referral dashboard links to the affiliate dashboard.
6. Phase 7: admin/risk/compliance, responsible gambling, security, i18n, performance, Docker/CI.
7. Then deploy with `REAL_MONEY_ENABLED=false`; ask before connecting any payment platform.

## Build/run

```bash
pnpm install
pnpm --filter api exec tsx scripts/postgres.ts start
pnpm --filter api prisma:migrate
pnpm --filter api prisma:seed
pnpm --filter api prisma:seed:chat   # optional: re-seed only the chat rooms/messages
pnpm build                     # scripts/build.mjs: API nest build + web next build
node apps/api/dist/main.js     # API on :4000
pnpm --filter web dev          # web on :3001 if using next dev -p 3001
(cd packages/ledger && pnpm exec vitest run)   # 8/8; root `pnpm test` hits Access denied
```

Do not use `pnpm --dir`/`pnpm --filter` for builds in this Windows shell; use `scripts/build.mjs` or absolute `.bin` paths. `pnpm db:start` fails with `Access is denied.`; run `pnpm exec tsx scripts/postgres.ts start` from `apps/api`.