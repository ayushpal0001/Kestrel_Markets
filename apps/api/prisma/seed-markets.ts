import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const markets = [
  {
    slug: "btc-above-70k",
    title: "Bitcoin above $70,000",
    description: "Will BTC/USD be above $70,000 at the close on 21 Dec 2026 18:00 UTC?",
    category: "CRYPTO" as const,
    endTime: new Date(Date.now() + 2 * 60 * 60 * 1000),
  },
  {
    slug: "eth-above-3500",
    title: "Ethereum above $3,500",
    description: "Will ETH/USD be above $3,500 at the close on 21 Dec 2026 18:00 UTC?",
    category: "CRYPTO" as const,
    endTime: new Date(Date.now() + 4 * 60 * 60 * 1000),
  },
  {
    slug: "sp500-higher-friday",
    title: "S&P 500 closes higher on Friday",
    description: "Will the S&P 500 close above its prior Friday close on 25 Dec 2026?",
    category: "INDEX" as const,
    endTime: new Date(Date.now() + 24 * 60 * 60 * 1000),
  },
  {
    slug: "gold-above-2400",
    title: "Gold above $2,400",
    description: "Will GOLD/USD be above $2,400 at the close on 22 Dec 2026 18:00 UTC?",
    category: "COMMODITY" as const,
    endTime: new Date(Date.now() + 6 * 60 * 60 * 1000),
  },
  {
    slug: "nvda-above-150",
    title: "NVIDIA above $150",
    description: "Will NVDA close above $150 on 22 Dec 2026?",
    category: "STOCK" as const,
    endTime: new Date(Date.now() + 3 * 60 * 60 * 1000),
  },
  {
    slug: "btc-below-60k",
    title: "Bitcoin below $60,000",
    description: "Will BTC/USD be below $60,000 at the close on 23 Dec 2026 18:00 UTC?",
    category: "CRYPTO" as const,
    endTime: new Date(Date.now() + 8 * 60 * 60 * 1000),
  },
];

async function main() {
  if (process.argv.includes("--reset")) {
    const slugs = markets.map((market) => market.slug);
    await prisma.ledgerEntry.deleteMany({ where: { idempotencyKey: { startsWith: "seed-ledger-" } } });
    await prisma.market.deleteMany({ where: { slug: { in: slugs } } });
    for (const email of ["alice@kestrel.dev", "marcus@kestrel.dev"]) {
      const wallet = await prisma.wallet.findFirst({
        where: { user: { email }, accountType: "DEMO" },
      });
      if (wallet) {
        const balance = email.startsWith("alice") ? 8420.5 : 12750.75;
        await prisma.wallet.update({ where: { id: wallet.id }, data: { balance } });
      }
    }
    console.log("seed market data reset");
  }

  const alice = await prisma.user.findUnique({
    where: { email: "alice@kestrel.dev" },
    include: { wallets: true },
  });
  const lp = await prisma.user.findUnique({
    where: { email: "marcus@kestrel.dev" },
    include: { wallets: true },
  });
  if (!alice || !lp) {
    console.log("Demo users missing; run prisma:seed first.");
    return;
  }
  const aliceWallet = alice.wallets.find((wallet) => wallet.accountType === "DEMO");
  const lpWallet = lp.wallets.find((wallet) => wallet.accountType === "DEMO");
  if (!aliceWallet || !lpWallet) {
    console.log("Demo wallets missing; run prisma:seed first.");
    return;
  }

  for (const spec of markets) {
    const existing = await prisma.market.findUnique({ where: { slug: spec.slug } });
    if (existing) {
      console.log(`exists ${spec.slug}`);
      continue;
    }

    const market = await prisma.market.create({
      data: {
        slug: spec.slug,
        title: spec.title,
        description: spec.description,
        category: spec.category,
        endTime: spec.endTime,
        outcomes: {
          create: [
            { label: "YES", ordinal: 0 },
            { label: "NO", ordinal: 1 },
          ],
        },
      },
      include: { outcomes: true },
    });

    const yes = market.outcomes[0];
    const price = 0.5;
    const buyAmount = 100;
    const sellAmount = 200;

    const maker = await prisma.order.create({
      data: {
        marketId: market.id,
        userId: lp.id,
        outcomeId: yes.id,
        side: "SELL",
        type: "LIMIT",
        price,
        amount: sellAmount,
        filledAmount: 100,
        sharesFilled: 200,
        status: "PARTIALLY_FILLED",
        idempotencyKey: `seed-maker-${market.slug}`,
      },
    });

    const taker = await prisma.order.create({
      data: {
        marketId: market.id,
        userId: alice.id,
        outcomeId: yes.id,
        side: "BUY",
        type: "LIMIT",
        price,
        amount: buyAmount,
        filledAmount: buyAmount,
        sharesFilled: 200,
        status: "FILLED",
        idempotencyKey: `seed-taker-${market.slug}`,
      },
    });

    await prisma.orderFill.create({
      data: {
        marketId: market.id,
        outcomeId: yes.id,
        takerOrderId: taker.id,
        makerOrderId: maker.id,
        price,
        amount: 100,
        shares: 200,
      },
    });

    const aliceBalance = Number(aliceWallet.balance) - 100;
    const lpBalance = Number(lpWallet.balance) + 100;
    await prisma.wallet.update({ where: { id: aliceWallet.id }, data: { balance: aliceBalance } });
    await prisma.wallet.update({ where: { id: lpWallet.id }, data: { balance: lpBalance } });

    await prisma.ledgerEntry.create({
      data: {
        userId: alice.id,
        accountType: "DEMO",
        type: "MARKET_ORDER",
        amount: -100,
        balanceAfter: aliceBalance,
        currency: "USD",
        refType: "ORDER",
        refId: taker.id,
        idempotencyKey: `seed-ledger-${market.slug}-buy`,
      },
    });
    await prisma.ledgerEntry.create({
      data: {
        userId: lp.id,
        accountType: "DEMO",
        type: "MARKET_ORDER",
        amount: 100,
        balanceAfter: lpBalance,
        currency: "USD",
        refType: "ORDER",
        refId: maker.id,
        idempotencyKey: `seed-ledger-${market.slug}-sell`,
      },
    });

    console.log(`seeded ${market.slug}`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });