# Kestrel Markets — domain model (entities)

Status: Phase 0. Money is integer **micro-units** (1 USD = 1_000_000; 1 satoshi-scale asset uses its own decimals) in new code. Legacy demo trade rows remain decimal until the Phase 2 cutover.

## 1. Identity, access and compliance

- **User** — id, email (unique), passwordHash, name, phone, country, locale, dateOfBirth, status, role, tier, kycStatus, marketingConsent, termsAcceptedAt, timestamps, deletedAt.
- **Session** — refresh-token hash, userAgent, ip, expiry, revocation, lastUsedAt, mfaVerifiedAt. Refresh-token rotation; device list.
- **UserMfa** — TOTP secret (encrypted), confirmedAt, lastUsedAt. Passkeys later (`WebAuthnCredential`).
- **VerificationToken** — email verification / password reset, hashed, expiry, usedAt.
- **OAuthAccount** — provider + providerAccountId → User.
- **KycSubmission / KycDocument** — tier, status, documents (encrypted storage key + SHA-256), reviewer, rejection reason.
- **SanctionsScreening** — provider reference, status, raw payload ref, timestamp.
- **AuditLog** — immutable actor/action/entity/entityId/metadata/ip/userAgent/createdAt.
- **AdminAccount** — email, passwordHash, AdminRole (SUPER_ADMIN, FINANCE, COMPLIANCE, RISK, MARKETS, SPORTSBOOK, CASINO, SUPPORT, MARKETING), permissions, active.
- **FourEyesApproval** — entity, requestedBy, approvedBy, status, payload hash, expiry; required for sensitive changes.
- **FeatureFlag** — key, enabled, description, timestamps.
- **Jurisdiction** — country, allowed products (Markets/Sports/Casino), age limit, block status, notes.
- **Limit** — userId, type (deposit/loss/wager/session), scope (DAILY/WEEKLY/MONTHLY), amount, currency, effectiveFrom, effectiveAt (increases delayed).
- **SelfExclusion / CoolOff** — userId, type, start, end, reason; enforced across products.
- **Ticket / TicketMessage / Attachment** — support.

## 2. Money and ledger (source of truth)

- **LedgerAccount** — id, code (unique), userId?, kind (USER, SYSTEM, INTERNAL), currency, normalSide, metadata. User demo/live sub-accounts per currency; system revenue/escrow/clearing accounts.
- **JournalEntry** — id, idempotencyKey (unique), type, refType/refId, userId?, memo, createdAt. Immutable once posted.
- **LedgerPosting** — id, journalId, accountId, amount (signed BigInt micro-units, debit positive), currency. Every journal has ≥2 postings and sums to zero per currency.
- **LedgerEntry (legacy)** — single-entry demo history; retained read-only during migration, then replaced by journals.
- **Wallet** — id, userId, accountType (DEMO/LIVE), currency, balance (legacy display cache; reconciled to ledger).
- **Transaction / Deposit / Withdrawal** — provider references, status, fees, idempotency, webhook events. Withdrawal pipeline: REQUESTED → RISK_CHECK → KYCC_GATE → APPROVED/REJECTED → PAID; cooling period, address whitelist, 2FA.
- **ChainAdapter** — interface: deposit address, confirmations, withdraw, sweep, refund, callback signature verification. Testnet by default; real adapters stubbed/disabled.
- **PaymentGateway / CryptoGateway** — interface: create intent, webhook, refund, reconcile. Sandbox by default; real adapters disabled.

## 3. Prediction markets

- **Event** — id, title, slug, category, tags, hubId, status, start/end, resolution rules summary.
- **Market** — id, eventId, type (BINARY, MULTI_NEG_RISK, MULTI_OPEN, COMBINATORIAL), question, rules, resolutionSource, resolveAt, tickSize, minOrderSize, feeSchedule, image, status (DRAFT, OPEN, CLOSED, PROPOSED, DISPUTE, FINAL, REDEEMABLE, INVALID), createdAt.
- **Outcome** — marketId, name, index, probability-ish price derived from book, negation group (for neg-risk), open-ended flag.
- **Order** — id, marketId, userId, side (BUY/SELL), outcomeId, type (LIMIT, MARKET, POST_ONLY), timeInForce (GTC/GTD), price, shareAmount, filledAmount, status (OPEN, PARTIAL, FILLED, CANCELLED), selfTradePrevention, expiry.
- **Fill** — id, orderId, matchOrderId, price, amount, fee, createdAt.
- **OrderBook** (derived) — bids/asks per outcome; price-time priority; complementary set minting/merging; no crossed book.
- **Position** — userId/market/outcome, shares, averagePrice, realized/unrealized P&L, open interest.
- **Resolution / OracleProposal / Dispute** — proposed outcome, proposer, bond, evidence, vote/dispute, final outcome, invalid flag, audit trail.
- **Redemption** — marketId, userId, amount, status, idempotent transaction.
- **PriceAlert / Watchlist / Comment / CommentLike / Report** — social/market data.
- **MarketComment** — marketId, userId, body, parentId, likes, reports, spam flags.

## 4. Casino (Originals + providers)

- **Game** — id, slug, family (DICE, LIMBO, CRASH, PLINKO, MINES, KENO, HI_LO, COIN_FLIP, WHEEL, TOWER, ROULETTE, BLACKJACK, BACCARAT, VIDEO_POKER, POKER), provider (IN_HOUSE, MOCK), rtp, houseEdge, minBet, maxBet, maxPayout, statefulness, status, art/sound refs.
- **GameRound** — id, gameId, userId, serverSeedHash, clientSeed, nonce, seedVersion, status (BETTING, ACTIVE, SETTLED, VOID), startedAt, endedAt, roundId (Crash).
- **GameBet / RoundBet** — id, roundId, gameId, userId, betAmount, currency, auto/manual, adjustment, payout, net, outcome, transactionId (idempotent), createdAt.
- **ProvablyFairSeed** — gameId/roundId, serverSeed (encrypted/revealed after rotation), serverSeedHash, clientSeed, nonce, commitmentBeforePlay, revealAt.
- **GameRoundState** — stateful games (Mines, Blackjack, Hi-Lo, Tower): current state, deck/hand/grid, pending actions, resume version.
- **ProviderSession / RoundTransaction** — provider, gameId, transactionId (idempotent), HMAC signature, debit/credit/rollback/end, balance snapshot.
- **LiveBetsFeed / BigWin / HighRoller** — derived feed items with privacy controls.
- **SlotReel / Payline / BonusFeature / Cascade** — mock slot model (5x3, paylines, free spins, cascades).
- **LiveDealerTile / TableSeat / VirtualTable** — mock live/virtual dealer model.

## 5. Sportsbook

- **Sport / Region / League / Event** — taxonomy; event has start, market groups.
- **Market / Selection** — sport market type (moneyline, spread, totals, etc.), selections with odds (decimal/fractional/American), line, status.
- **OddsFeed / ResultsFeed** — adapters; simulator produces fixtures, live clock/score, odds movement.
- **Bet / BetLeg / BetSelection** — stake, currency, bet type (SINGLE, ACUMULATOR, SYSTEM, SAME_GAME_MULTI), selections, odds at placement, oddsChangeAccepted, status (OPEN, SETTLED, VOID, CASHED_OUT, REJECTED), potential/actual payout, settlement result (WIN/LOSE/PUSH/HALF_WIN/DEAD_HEAT/VOID).
- **CashoutOffer / Cashout** — full/partial, server-priced with margin, expiry, idempotency.
- **PromotionApplication / BetProtection / OddsBoost / RefundOffer** — promo engine attached to bets.
- **Settlement / SettlementLeg** — result feed/manual, idempotent, per-leg and bet-level.
- **TraderMargin / Liability / Exposure / SuspendWindow** — risk per sport/league/market/selection.
- **Fixture / LiveClock / Score / Statistic** — simulated live data.

## 6. VIP, rewards, promotions

- **LoyaltyTransaction** — userId, points, source (WAGER, FEES, RAKEBACK, BONUS, LEVEL_UP), product, multiplier, refType/refId, balanceAfter, createdAt.
- **Tier / TierBenefit** — name, wager threshold, benefits (rakeback %, boosts, host), original names.
- **RakebackAccrual / RakebackClaim** — accrual per wagering batch, claim idempotency, expiry.
- **PromoCode / Promotion / Eligibility / Redemption / WageringProgress** — code, type (DEPOSIT_MATCH, FREE_BET, FREE_SPINS, ODDS_BOOST, BET_PROTECTION, RELOAD, RACE, CHALLENGE, REFERRAL), value, requirements, expiry, abuse checks, T&Cs.
- **Race / Leaderboard / PrizePool / Entry** — contests across products.
- **Referral / ReferralClick / ReferralCommission** — tracking links, sub-IDs, campaigns, commission model (REV_SHARE, CPA, HYBRID), fraud checks, ledger payout.

## 7. Social and chat

- **ChatRoom / ChatMessage / ChatReaction / RoomModeration** — global/language rooms, tips, rain, slow mode, mutes, filters, rate limits.
- **UserProfile / PrivacySetting / Follow / ActivityFeedItem / ShareCard** — public stats toggle, leaderboards, activity.
- **LiveBetFeedItem** — anonymized or user-visible bets, "hide my bets" toggle.
- **Affiliate / AffiliateCreative / AffiliateClick / AffiliateCommission** — sub-IDs, campaigns, dashboard, ledger payouts.

## 8. Admin, risk and ops

- **User360** — read model: wallet, bets, limits, KYC, devices, notes, cases.
- **RiskCase / RiskRule / RiskEvent** — multi-accounting (device/IP), bonus abuse, abnormal win rate, wash trading, manipulation; case status/actions.
- **OrderBookSnapshot / MarketHalt / GlobalCancelOnly** — operational state.
- **ProviderConfig / GameConfig / FeeConfig / HouseEdgeConfig / SportsMarginConfig** — admin-editable with four-eyes and audit.
- **CmsEntry** — banners, articles, FAQ, legal, translations.
- **Notification / Broadcast** — users, alerts, resolutions, system.
- **ReconciliationRun / ReconciliationDrift** — nightly ledger/collateral/provider checks and alerts.

## 9. Key relationships (simplified)

```
User 1─1 Wallet (per currency/account)
User 1─N LedgerAccount 1─N LedgerPosting N─1 JournalEntry
User 1─N Order 1─N Fill; Market 1─N Outcome; Market 1─N Order; Event 1─N Market
User 1─N GameRound 1─N GameBet; GameRound 1─1 ProvablyFairSeed / GameRoundState
User 1─N Bet 1─N BetLeg N─1 Selection; Selection N─1 Market
User 1─N LoyaltyTransaction / RakebackAccrual / PromoRedemption
User 1─N ChatMessage; User 1─N Follow (follower/following)
User 1─1 Referral 1─N ReferralClick / ReferralCommission
AdminAccount 1─N FourEyesApproval / AuditLog
```

Integrity rules: journals balance per currency; wallet balance = sum of postings; no negative user balances beyond configured credit; bets reserve → settle atomically; market book never crossed; deterministic replay reproduces fills; provably-fair seeds committed before bets; settlement idempotent by event ID; limits/self-exclusion enforced across all products; promotions never apply to excluded/limit-flagged users.