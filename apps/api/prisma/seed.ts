import { PrismaClient } from "@prisma/client";
import argon2 from "argon2";
import { seedSports } from "./sports-seed";
import { seedChat } from "./seed-chat";

const prisma = new PrismaClient();

const DEMO_PASSWORD = "Demo1234!";
const ADMIN_PASSWORD = "Admin123!456";
const FINANCE_PASSWORD = "Finance123!456";

const assets = [
  // Forex (12)
  { symbol: "EUR/USD", name: "Euro / US Dollar", category: "FOREX", decimals: 5, minStake: 1, maxStake: 5000, payoutRate: 0.78, isOtc: false },
  { symbol: "GBP/USD", name: "Pound / US Dollar", category: "FOREX", decimals: 5, minStake: 1, maxStake: 5000, payoutRate: 0.77, isOtc: false },
  { symbol: "USD/JPY", name: "US Dollar / Japanese Yen", category: "FOREX", decimals: 3, minStake: 1, maxStake: 5000, payoutRate: 0.76, isOtc: false },
  { symbol: "AUD/USD", name: "Australian Dollar / US Dollar", category: "FOREX", decimals: 5, minStake: 1, maxStake: 5000, payoutRate: 0.77, isOtc: false },
  { symbol: "USD/CHF", name: "US Dollar / Swiss Franc", category: "FOREX", decimals: 5, minStake: 1, maxStake: 5000, payoutRate: 0.75, isOtc: false },
  { symbol: "USD/CAD", name: "US Dollar / Canadian Dollar", category: "FOREX", decimals: 5, minStake: 1, maxStake: 5000, payoutRate: 0.76, isOtc: false },
  { symbol: "NZD/USD", name: "New Zealand Dollar / US Dollar", category: "FOREX", decimals: 5, minStake: 1, maxStake: 5000, payoutRate: 0.76, isOtc: false },
  { symbol: "EUR/GBP", name: "Euro / Pound", category: "FOREX", decimals: 5, minStake: 1, maxStake: 5000, payoutRate: 0.74, isOtc: true },
  { symbol: "EUR/JPY", name: "Euro / Japanese Yen", category: "FOREX", decimals: 3, minStake: 1, maxStake: 5000, payoutRate: 0.75, isOtc: true },
  { symbol: "GBP/JPY", name: "Pound / Japanese Yen", category: "FOREX", decimals: 3, minStake: 1, maxStake: 5000, payoutRate: 0.74, isOtc: true },
  { symbol: "AUD/JPY", name: "Australian Dollar / Japanese Yen", category: "FOREX", decimals: 3, minStake: 1, maxStake: 5000, payoutRate: 0.74, isOtc: true },
  { symbol: "USD/TRY", name: "US Dollar / Turkish Lira", category: "FOREX", decimals: 2, minStake: 1, maxStake: 2000, payoutRate: 0.71, isOtc: true },

  // Crypto (12)
  { symbol: "BTC/USD", name: "Bitcoin / US Dollar", category: "CRYPTO", decimals: 2, minStake: 1, maxStake: 10000, payoutRate: 0.82, isOtc: false },
  { symbol: "ETH/USD", name: "Ethereum / US Dollar", category: "CRYPTO", decimals: 2, minStake: 1, maxStake: 10000, payoutRate: 0.8, isOtc: false },
  { symbol: "SOL/USD", name: "Solana / US Dollar", category: "CRYPTO", decimals: 2, minStake: 1, maxStake: 5000, payoutRate: 0.79, isOtc: false },
  { symbol: "BNB/USD", name: "BNB / US Dollar", category: "CRYPTO", decimals: 2, minStake: 1, maxStake: 5000, payoutRate: 0.78, isOtc: false },
  { symbol: "XRP/USD", name: "XRP / US Dollar", category: "CRYPTO", decimals: 4, minStake: 1, maxStake: 5000, payoutRate: 0.77, isOtc: false },
  { symbol: "ADA/USD", name: "Cardano / US Dollar", category: "CRYPTO", decimals: 4, minStake: 1, maxStake: 5000, payoutRate: 0.77, isOtc: false },
  { symbol: "AVAX/USD", name: "Avalanche / US Dollar", category: "CRYPTO", decimals: 2, minStake: 1, maxStake: 5000, payoutRate: 0.76, isOtc: false },
  { symbol: "LINK/USD", name: "Chainlink / US Dollar", category: "CRYPTO", decimals: 2, minStake: 1, maxStake: 5000, payoutRate: 0.76, isOtc: false },
  { symbol: "DOT/USD", name: "Polkadot / US Dollar", category: "CRYPTO", decimals: 4, minStake: 1, maxStake: 5000, payoutRate: 0.75, isOtc: false },
  { symbol: "LTC/USD", name: "Litecoin / US Dollar", category: "CRYPTO", decimals: 2, minStake: 1, maxStake: 5000, payoutRate: 0.76, isOtc: false },
  { symbol: "BCH/USD", name: "Bitcoin Cash / US Dollar", category: "CRYPTO", decimals: 2, minStake: 1, maxStake: 5000, payoutRate: 0.75, isOtc: false },
  { symbol: "TRX/USD", name: "TRON / US Dollar", category: "CRYPTO", decimals: 4, minStake: 1, maxStake: 5000, payoutRate: 0.75, isOtc: false },

  // Commodities (6)
  { symbol: "GOLD/USD", name: "Gold / US Dollar", category: "COMMODITY", decimals: 2, minStake: 1, maxStake: 10000, payoutRate: 0.8, isOtc: false },
  { symbol: "SILVER/USD", name: "Silver / US Dollar", category: "COMMODITY", decimals: 2, minStake: 1, maxStake: 10000, payoutRate: 0.78, isOtc: false },
  { symbol: "WTI OIL/USD", name: "WTI Crude Oil / US Dollar", category: "COMMODITY", decimals: 2, minStake: 1, maxStake: 5000, payoutRate: 0.77, isOtc: true },
  { symbol: "BRENT OIL/USD", name: "Brent Crude Oil / US Dollar", category: "COMMODITY", decimals: 2, minStake: 1, maxStake: 5000, payoutRate: 0.77, isOtc: true },
  { symbol: "COPPER/USD", name: "Copper / US Dollar", category: "COMMODITY", decimals: 3, minStake: 1, maxStake: 5000, payoutRate: 0.76, isOtc: true },
  { symbol: "NAT GAS/USD", name: "Natural Gas / US Dollar", category: "COMMODITY", decimals: 2, minStake: 1, maxStake: 5000, payoutRate: 0.74, isOtc: true },

  // Stocks (10)
  { symbol: "AAPL", name: "Apple Inc.", category: "STOCK", decimals: 2, minStake: 1, maxStake: 10000, payoutRate: 0.79, isOtc: false },
  { symbol: "MSFT", name: "Microsoft Corp.", category: "STOCK", decimals: 2, minStake: 1, maxStake: 10000, payoutRate: 0.79, isOtc: false },
  { symbol: "GOOGL", name: "Alphabet Inc.", category: "STOCK", decimals: 2, minStake: 1, maxStake: 10000, payoutRate: 0.78, isOtc: false },
  { symbol: "AMZN", name: "Amazon.com Inc.", category: "STOCK", decimals: 2, minStake: 1, maxStake: 10000, payoutRate: 0.78, isOtc: false },
  { symbol: "NVDA", name: "NVIDIA Corp.", category: "STOCK", decimals: 2, minStake: 1, maxStake: 10000, payoutRate: 0.8, isOtc: false },
  { symbol: "META", name: "Meta Platforms Inc.", category: "STOCK", decimals: 2, minStake: 1, maxStake: 10000, payoutRate: 0.78, isOtc: false },
  { symbol: "TSLA", name: "Tesla Inc.", category: "STOCK", decimals: 2, minStake: 1, maxStake: 10000, payoutRate: 0.77, isOtc: false },
  { symbol: "AMD", name: "Advanced Micro Devices", category: "STOCK", decimals: 2, minStake: 1, maxStake: 10000, payoutRate: 0.77, isOtc: false },
  { symbol: "NFLX", name: "Netflix Inc.", category: "STOCK", decimals: 2, minStake: 1, maxStake: 10000, payoutRate: 0.76, isOtc: false },
  { symbol: "JPM", name: "JPMorgan Chase & Co.", category: "STOCK", decimals: 2, minStake: 1, maxStake: 10000, payoutRate: 0.76, isOtc: false },

  // Indices (6)
  { symbol: "US500", name: "US 500 Index", category: "INDEX", decimals: 1, minStake: 1, maxStake: 10000, payoutRate: 0.8, isOtc: false },
  { symbol: "US100", name: "US 100 Index", category: "INDEX", decimals: 1, minStake: 1, maxStake: 10000, payoutRate: 0.79, isOtc: false },
  { symbol: "US30", name: "US 30 Index", category: "INDEX", decimals: 1, minStake: 1, maxStake: 10000, payoutRate: 0.79, isOtc: false },
  { symbol: "DE40", name: "DAX 40 Index", category: "INDEX", decimals: 1, minStake: 1, maxStake: 5000, payoutRate: 0.77, isOtc: true },
  { symbol: "N500", name: "Nifty 50 Index", category: "INDEX", decimals: 1, minStake: 1, maxStake: 5000, payoutRate: 0.78, isOtc: true },
  { symbol: "JP225", name: "Nikkei 225 Index", category: "INDEX", decimals: 1, minStake: 1, maxStake: 5000, payoutRate: 0.77, isOtc: true },
];

const expiryOptions = [30, 60, 120, 300, 600, 1800, 7200];

async function main() {
  console.log("Seeding Kestrel Markets (development data)...");

  // Guard: never wipe an existing database. The production start command runs
  // this on every boot; the first boot creates data, later boots no-op.
  const existingUsers = await prisma.user.count();
  if (existingUsers > 0) {
    console.log("Existing data found; skipping seed.");
    return;
  }

  // Dev-only reset. Production must never run this script.
  await prisma.$transaction([
    prisma.tradeEvent.deleteMany(),
    prisma.trade.deleteMany(),
    prisma.tick.deleteMany(),
    prisma.candle.deleteMany(),
    prisma.ledgerEntry.deleteMany(),
    prisma.wallet.deleteMany(),
    prisma.session.deleteMany(),
    prisma.verificationToken.deleteMany(),
    prisma.userMfa.deleteMany(),
    prisma.userSetting.deleteMany(),
    prisma.kycDocument.deleteMany(),
    prisma.kycSubmission.deleteMany(),
    prisma.ticketMessage.deleteMany(),
    prisma.attachment.deleteMany(),
    prisma.ticket.deleteMany(),
    prisma.referralCommission.deleteMany(),
    prisma.referralClick.deleteMany(),
    prisma.referral.deleteMany(),
    prisma.tournamentParticipant.deleteMany(),
    prisma.leaderboardEntry.deleteMany(),
    prisma.signal.deleteMany(),
    prisma.sentimentSnapshot.deleteMany(),
    prisma.assetRevision.deleteMany(),
    prisma.asset.deleteMany(),
    prisma.promoCode.deleteMany(),
    prisma.deposit.deleteMany(),
    prisma.withdrawal.deleteMany(),
    prisma.page.deleteMany(),
    prisma.article.deleteMany(),
    prisma.glossaryTerm.deleteMany(),
    prisma.faq.deleteMany(),
    prisma.videoLesson.deleteMany(),
    prisma.auditLog.deleteMany(),
    prisma.oAuthAccount.deleteMany(),
    prisma.adminAccount.deleteMany(),
    prisma.blockedCountry.deleteMany(),
    prisma.user.deleteMany(),
  ]);

  for (const country of ["AF", "BY", "KP", "SD"]) {
    await prisma.blockedCountry.create({ data: { code: country, reason: "Restricted jurisdiction" } });
  }

  for (const a of assets) {
    await prisma.asset.create({
      data: {
        symbol: a.symbol,
        name: a.name,
        category: a.category,
        decimals: a.decimals,
        minStake: a.minStake,
        maxStake: a.maxStake,
        payoutRate: a.payoutRate,
        isOtc: a.isOtc,
        expiryOptions,
        tradingHours:
          a.category === "CRYPTO"
            ? { session: "24/7", timezone: "UTC" }
            : { session: "Sun 22:00 - Fri 21:00", timezone: "UTC", days: [1, 2, 3, 4, 5, 6] },
      },
    });
  }

  const passwordHash = await argon2.hash(DEMO_PASSWORD, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
  const adminHash = await argon2.hash(ADMIN_PASSWORD, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
  const financeHash = await argon2.hash(FINANCE_PASSWORD, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });

  const demoData = [
    { email: "alice@kestrel.dev", name: "Alice Bennett", country: "GB", tier: "STANDARD", balance: 8420.5, locale: "en" },
    { email: "marcus@kestrel.dev", name: "Marcus Reed", country: "DE", tier: "PRO", balance: 12750.75, locale: "en" },
    { email: "priya@kestrel.dev", name: "Priya Nair", country: "IN", tier: "VIP", balance: 31250.0, locale: "en" },
  ];

  const users = [];
  for (const [index, demo] of demoData.entries()) {
    const user = await prisma.user.create({
      data: {
        email: demo.email,
        name: demo.name,
        country: demo.country,
        locale: demo.locale,
        dateOfBirth: new Date(1990 + index, 4, 15),
        passwordHash,
        emailVerifiedAt: new Date(),
        termsAcceptedAt: new Date(),
        tier: demo.tier,
        totalDeposits: demo.balance,
        wallets: {
          create: [
            { accountType: "DEMO", balance: demo.balance },
            { accountType: "LIVE", balance: 0 },
          ],
        },
        settings: {
          create: {
            theme: "dark",
            soundEnabled: true,
            oneClickTrade: false,
            confirmations: true,
            emailNotifications: true,
          },
        },
        ledger: {
          create: {
            accountType: "DEMO",
            type: "BONUS",
            amount: demo.balance,
            balanceAfter: demo.balance,
            idempotencyKey: `seed-bonus-${demo.email}`,
            refType: "SEED",
          },
        },
      },
    });
    users.push(user);
  }

  await prisma.adminAccount.createMany({
    data: [
      { email: "admin@kestrel.dev", passwordHash: adminHash, role: "SUPER_ADMIN", permissions: ["*"] },
      { email: "finance@kestrel.dev", passwordHash: financeHash, role: "FINANCE", permissions: ["finance:read", "finance:write"] },
    ],
  });

  const [eurUsd, btcUsd, us500, aapl] = await prisma.asset.findMany({
    where: { symbol: { in: ["EUR/USD", "BTC/USD", "US500", "AAPL"] } },
  });

  const tournaments = [
    {
      name: "Kestrel Sprint — EUR/USD",
      assetId: eurUsd.id,
      startAt: new Date(Date.now() - 1000 * 60 * 60 * 2),
      endAt: new Date(Date.now() + 1000 * 60 * 60 * 6),
      prizePool: 2500,
      status: "ACTIVE",
      rules: { scoring: "profit", entryFee: 0 },
    },
    {
      name: "Crypto Weekend — BTC/USD",
      assetId: btcUsd.id,
      startAt: new Date(Date.now() + 1000 * 60 * 60 * 12),
      endAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 2),
      prizePool: 5000,
      status: "UPCOMING",
      rules: { scoring: "wins", entryFee: 0 },
    },
    {
      name: "Index Showdown — US500",
      assetId: us500.id,
      startAt: new Date(Date.now() - 1000 * 60 * 60 * 24),
      endAt: new Date(Date.now() - 1000 * 60 * 60 * 3),
      prizePool: 10000,
      status: "COMPLETED",
      rules: { scoring: "profit", entryFee: 0 },
    },
  ];

  for (const [index, tournament] of tournaments.entries()) {
    const created = await prisma.tournament.create({ data: tournament });
    const participantUsers = [users[0], users[1], users[2]].filter(Boolean);
    for (const [pIndex, user] of participantUsers.entries()) {
      await prisma.tournamentParticipant.create({
        data: {
          tournamentId: created.id,
          userId: user.id,
          score: Math.max(0, 1200 - index * 180 + pIndex * 140),
          profit: [420.5, -120, 890][pIndex],
          tradesCount: 24 + pIndex * 7,
          wins: 15 + pIndex,
          losses: 9 + pIndex * 2,
        },
      });
    }
  }

  const leaderboard = [
    ["Trader_7F3A", 4820, 96, 71, 25],
    ["Trader_2C91", 3975, 88, 64, 24],
    ["Trader_9E04", 3210, 81, 58, 23],
    ["Trader_4B77", 2890, 76, 55, 21],
    ["Trader_1A5D", 2410, 72, 51, 21],
    ["Trader_8C2E", 1980, 68, 47, 21],
  ];
  for (const [displayName, score, tradesCount, wins, losses] of leaderboard) {
    await prisma.leaderboardEntry.create({
      data: {
        period: "WEEK",
        displayName,
        score,
        tradesCount,
        wins,
        losses,
        periodStart: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        periodEnd: new Date(),
      },
    });
  }

  const articles = [
    {
      slug: "how-payouts-work",
      title: "How payouts work on short-term trades",
      excerpt: "Payout percentages are set by the asset and expiry, not by your prediction. Here is the arithmetic.",
      body: "Every trade pays a fixed percentage of your stake if you are right. A 78% payout means a $100 stake returns $178 on a win, including your stake. The house edge is built into that percentage.\n\nPayouts vary by asset, volatility and time to expiry. Shorter expiries usually carry a lower payout because the price has less time to move. Always check the live payout before you commit a stake.\n\nIn demo mode, payouts use simulated market data and the same engine as live accounts, so the arithmetic is honest even though the prices are not.",
      category: "Trading basics",
      tags: ["payouts", "pricing", "beginner"],
      author: "Kestrel Research",
      readingTime: 4,
    },
    {
      slug: "reading-candlesticks",
      title: "Reading a candlestick in 60 seconds",
      excerpt: "Body, wicks, direction and context — the minimum you need to read a price chart.",
      body: "A candle shows the open, high, low and close for a chosen period. A green or hollow body means the close was above the open; a red or filled body means it closed lower.\n\nThe wicks show how far price travelled in both directions. Long upper wicks can signal rejection at a high; long lower wicks can signal support.\n\nA single candle is not a prediction. Use it with volume, trend and the expiry horizon. Kestrel signals are informational and are not financial advice.",
      category: "Education",
      tags: ["charts", "candlesticks"],
      author: "Kestrel Research",
      readingTime: 3,
    },
    {
      slug: "risk-management",
      title: "Risk management when every trade is small",
      excerpt: "Fixed-stakes feel small until a losing streak adds up. Size for the streak, not the single trade.",
      body: "A trade is a binary outcome with a fixed payout. That means variance is high relative to stake size. A sensible plan caps how much you risk in a day and stops you chasing losses.\n\nUse demo mode to test a stake size and a timing plan for at least 50 trades. Track win rate, average payout and drawdown. If a strategy needs you to bet bigger after losses, it is not a strategy — it is a recovery plan.\n\nKestrel provides deposit limits, daily loss limits and session reminders. Use them before you need them.",
      category: "Risk",
      tags: ["risk", "bankroll"],
      author: "Kestrel Research",
      readingTime: 5,
    },
    {
      slug: "demo-vs-live",
      title: "Demo vs live: what is the same, what is not",
      excerpt: "The engine and interface are shared. The money is not. Know the difference before you trade.",
      body: "Demo accounts use virtual funds and simulated prices. Live accounts use real funds and regulated market data (where available). The order flow, payout arithmetic and settlement rules are designed to match.\n\nWhat is not the same: psychological pressure, liquidity, slippage and the consequences of a loss. Demo results are not a forecast of live results.\n\nKestrel ships in simulation mode by default. Real-money trading remains disabled until licensing, payment providers and legal review are complete.",
      category: "Accounts",
      tags: ["demo", "live", "account"],
      author: "Kestrel Compliance",
      readingTime: 3,
    },
    {
      slug: "expiries-and-timestamps",
      title: "Expiry, timestamps and the settlement price",
      excerpt: "Why your trade settles on the server's price and clock, not your screen.",
      body: "When you place a trade, the server locks the entry price and the expiry time. Your screen shows a countdown, but the server controls the clock.\n\nAt expiry, the settlement price is taken from the persisted tick for the asset. If the price is higher than the entry for an Up trade (or lower for a Down trade), the trade wins; if it is lower, it loses. An exact tie refunds the stake.\n\nTicks and settlement prices are stored so every outcome can be audited and reproduced.",
      category: "Trading basics",
      tags: ["expiry", "settlement", "fairness"],
      author: "Kestrel Engineering",
      readingTime: 4,
    },
    {
      slug: "market-hours-otc",
      title: "Market hours, sessions and OTC markets",
      excerpt: "Why some markets are labelled OTC and what that means for price ticks.",
      body: "Major forex and index markets have sessions. Outside those sessions, prices may be synthesized from a model rather than a single exchange feed. Kestrel labels these markets clearly as OTC.\n\nOTC quotes can be wider and less directly comparable to exchange prices. That is not a defect; it is a different market. Check the asset label before you trade.\n\nCrypto trades around the clock on most venues, but still on the simulator's schedule in demo mode.",
      category: "Markets",
      tags: ["otc", "market-hours"],
      author: "Kestrel Research",
      readingTime: 3,
    },
  ];

  for (const article of articles) {
    await prisma.article.create({
      data: {
        ...article,
        publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * (articles.length - articles.indexOf(article))),
      },
    });
  }

  const glossary = [
    { term: "Payout", definition: "The percentage of your stake you receive on a winning trade, in addition to the return of your stake.", category: "Trading" },
    { term: "Up / Down", definition: "A prediction that the settlement price will be higher (Up) or lower (Down) than the locked entry price at expiry.", category: "Trading" },
    { term: "Expiry", definition: "The exact moment a trade is settled using the server's price and clock.", category: "Trading" },
    { term: "Stake", definition: "The amount of funds you commit to a trade. A losing trade costs the stake.", category: "Trading" },
    { term: "Tie", definition: "A settlement where the price equals the entry price exactly. The stake is refunded.", category: "Trading" },
    { term: "OTC", definition: "Over-the-counter. A market priced outside a single primary exchange, often outside regular hours.", category: "Markets" },
    { term: "GBM", definition: "Geometric Brownian motion, a mathematical model of price movement with drift and volatility used by the simulator.", category: "Market data" },
    { term: "OHLC", definition: "Open, high, low and close — the four prices that make up a candle.", category: "Charts" },
    { term: "SMA / EMA", definition: "Simple and exponential moving averages, which smooth price history to show trend direction.", category: "Indicators" },
    { term: "RSI", definition: "Relative Strength Index, a momentum oscillator typically ranging from 0 to 100.", category: "Indicators" },
    { term: "Bollinger Bands", definition: "A moving average with volatility bands above and below it.", category: "Indicators" },
    { term: "MACD", definition: "Moving Average Convergence Divergence, a trend and momentum indicator.", category: "Indicators" },
    { term: "Drawdown", definition: "The peak-to-trough decline in an account balance or equity curve.", category: "Risk" },
    { term: "Settlement", definition: "The server-side resolution of a trade at expiry using a persisted price.", category: "Trading" },
    { term: "Demo account", definition: "An account with virtual funds used to practise trading. It is not real money.", category: "Accounts" },
  ];

  for (const [index, term] of glossary.entries()) {
    await prisma.glossaryTerm.create({
      data: {
        term: term.term,
        slug: term.term.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
        definition: term.definition,
        category: term.category,
        order: index,
      },
    });
  }

  const faqs = [
    { question: "Is Kestrel really simulation mode?", answer: "Yes. The default is virtual funds and simulated prices. Real-money trading is behind a feature flag that is off until licensing and providers are ready.", category: "Accounts" },
    { question: "Can I lose more than my stake?", answer: "In a single trade, no. You lose the stake if the trade is wrong. Account-level losses are limited by your balance and any deposit or loss limits you set.", category: "Risk" },
    { question: "What happens on an exact tie?", answer: "Your stake is refunded. No payout is added.", category: "Trading" },
    { question: "How is the settlement price chosen?", answer: "The server uses a persisted tick for the asset at expiry. Client prices and clocks are never trusted.", category: "Trading" },
    { question: "Why is an asset labelled OTC?", answer: "OTC means the price is not from a single primary exchange, often outside regular hours. Check the label and trading hours.", category: "Markets" },
    { question: "How do I reset my demo balance?", answer: "Open the account area and use Reset demo balance. This restores the starting demo amount and writes an auditable ledger entry.", category: "Accounts" },
    { question: "When do I need KYC?", answer: "Identity verification is required before withdrawals and for real-money accounts. Demo trading does not require documents.", category: "Accounts" },
    { question: "What does a payout of 80% mean?", answer: "A $100 stake returns $180 on a win, including the stake. A loss costs $100.", category: "Trading" },
  ];

  for (const [index, faq] of faqs.entries()) {
    await prisma.faq.create({ data: { ...faq, order: index } });
  }

  const videos = [
    { title: "Demo walkthrough: placing your first trade", slug: "first-trade", description: "A 3-minute tour of the terminal, stake sizing and a 30-second expiry.", videoUrl: "https://example.com/first-trade.mp4", durationSec: 198, order: 1 },
    { title: "Reading the payout and expiry panel", slug: "payout-panel", description: "How payout %, min/max stake and expiry mode affect your trade.", videoUrl: "https://example.com/payout-panel.mp4", durationSec: 142, order: 2 },
    { title: "Responsible trading habits", slug: "responsible", description: "Limits, cool-off and session reminders explained.", videoUrl: "https://example.com/responsible.mp4", durationSec: 240, order: 3 },
  ];

  for (const video of videos) {
    await prisma.videoLesson.create({ data: video });
  }

  await prisma.promoCode.createMany({
    data: [
      { code: "WELCOME10", type: "PERCENT", value: 10, minDeposit: 20, maxUses: 1000 },
      { code: "DEMO50", type: "PERCENT", value: 50, minDeposit: 0, maxUses: 100 },
      { code: "VIP20", type: "FIXED", value: 20, minDeposit: 500, maxUses: 50 },
    ],
  });

  // Demo wallet-credit promos (deposits are not enabled yet) plus an expired code
  // that the redemption endpoint rejects.
  const promoSeeds = [
    { code: "WELCOME100", type: "WALLET_CREDIT", value: 100, minDeposit: 0, maxUses: 1000 },
    { code: "LUCKY25", type: "WALLET_CREDIT", value: 25, minDeposit: 0, maxUses: 500 },
    { code: "EXPIRED20", type: "WALLET_CREDIT", value: 20, minDeposit: 0, maxUses: 100, expiresAt: new Date("2026-12-01T00:00:00Z") },
  ];
  for (const promo of promoSeeds) {
    await prisma.promoCode.upsert({
      where: { code: promo.code },
      update: {},
      create: promo,
    });
  }

  for (const tier of [
    { code: "BRONZE", name: "Bronze", minTurnover: 0, rateBps: 10 },
    { code: "SILVER", name: "Silver", minTurnover: 1000, rateBps: 50 },
    { code: "GOLD", name: "Gold", minTurnover: 5000, rateBps: 100 },
    { code: "PLATINUM", name: "Platinum", minTurnover: 25000, rateBps: 200 },
    { code: "DIAMOND", name: "Diamond", minTurnover: 100000, rateBps: 300 },
  ]) {
    await prisma.vipTier.upsert({ where: { code: tier.code }, update: tier, create: tier });
  }

  await prisma.featureFlag.createMany({
    data: [
      { key: "realMoney", enabled: false, description: "Real-money deposits and withdrawals are disabled pending licensing and providers." },
      { key: "trading", enabled: true, description: "Demo trading is enabled." },
      { key: "tournaments", enabled: true, description: "Virtual tournaments are enabled." },
      { key: "referrals", enabled: true, description: "Referral program is enabled in demo mode." },
    ],
  });

  await seedSports(prisma);
  await seedChat(prisma);

  console.log(`Seed complete: ${assets.length} assets, ${users.length} demo users, 3 admins, content and tournaments.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });