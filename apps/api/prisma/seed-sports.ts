import { PrismaClient } from "@prisma/client";
import { seedSports } from "./sports-seed";

async function main() {
  const prisma = new PrismaClient();
  try {
    await seedSports(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});