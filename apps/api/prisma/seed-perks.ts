import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const tiers = [
  { code: "BRONZE", name: "Bronze", minTurnover: 0, rateBps: 10 },
  { code: "SILVER", name: "Silver", minTurnover: 1000, rateBps: 50 },
  { code: "GOLD", name: "Gold", minTurnover: 5000, rateBps: 100 },
  { code: "PLATINUM", name: "Platinum", minTurnover: 25000, rateBps: 200 },
  { code: "DIAMOND", name: "Diamond", minTurnover: 100000, rateBps: 300 },
];

const promos = [
  { code: "WELCOME100", type: "WALLET_CREDIT", value: 100, minDeposit: 0, maxUses: 1000 },
  { code: "LUCKY25", type: "WALLET_CREDIT", value: 25, minDeposit: 0, maxUses: 500 },
  { code: "EXPIRED20", type: "WALLET_CREDIT", value: 20, minDeposit: 0, maxUses: 100, expiresAt: new Date("2026-12-01T00:00:00Z") },
];

async function main() {
  for (const tier of tiers) {
    await prisma.vipTier.upsert({ where: { code: tier.code }, update: tier, create: tier });
  }
  for (const promo of promos) {
    await prisma.promoCode.upsert({ where: { code: promo.code }, update: {}, create: promo });
  }
  console.log(`Seeded ${tiers.length} VIP tiers and ${promos.length} promo codes`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });