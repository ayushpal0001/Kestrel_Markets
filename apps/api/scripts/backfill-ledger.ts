import { PrismaService } from "../src/prisma/prisma.service";
import { LedgerService } from "../src/ledger/ledger.service";

/**
 * One-off cutover: every LedgerEntry row becomes a two-entry JournalEntry.
 * Idempotent — rows whose idempotencyKey already exists are skipped.
 */
async function main() {
  const prisma = new PrismaService();
  const ledger = new LedgerService(prisma);

  const entries = await prisma.ledgerEntry.findMany({ orderBy: { createdAt: "asc" } });
  let written = 0;
  let skipped = 0;

  for (const entry of entries) {
    const changed = await ledger.backfillLegacyEntry({
      userId: entry.userId,
      type: entry.type,
      amount: entry.amount,
      currency: entry.currency,
      refType: entry.refType,
      refId: entry.refId,
      idempotencyKey: entry.idempotencyKey,
    });
    if (changed) written += 1;
    else skipped += 1;
  }

  console.log(JSON.stringify({ scanned: entries.length, written, skipped }, null, 2));
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});