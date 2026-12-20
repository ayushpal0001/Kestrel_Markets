import { Injectable, NotFoundException, UnauthorizedException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { LedgerService, microsFromDecimal } from "../ledger/ledger.service";
import { env } from "../config/env";
import { randomToken } from "../auth/crypto";

@Injectable()
export class DemoService {
  constructor(private readonly prisma: PrismaService, private readonly ledger: LedgerService) {}

  async balances(userId: string) {
    const wallets = await this.prisma.wallet.findMany({ where: { userId }, orderBy: { accountType: "asc" } });
    return wallets.map((wallet) => ({
      accountType: wallet.accountType,
      balance: Number(wallet.balance),
      currency: wallet.currency,
    }));
  }

  async reset(userId: string) {
    const demo = await this.prisma.wallet.findUnique({
      where: { userId_accountType: { userId, accountType: "DEMO" } },
    });
    if (!demo) throw new NotFoundException("Demo wallet not found");
    const delta = env.demoBalance - Number(demo.balance);
    if (delta === 0) return { balance: Number(demo.balance), currency: demo.currency };

    const balance = await this.prisma.$transaction(async (tx) => {
      await tx.wallet.update({ where: { id: demo.id }, data: { balance: env.demoBalance } });
      await this.ledger.postJournal(tx, {
        userId,
        currency: demo.currency,
        type: "ADJUSTMENT",
        memo: "Demo balance reset",
        amountMicros: microsFromDecimal(delta.toString()),
        refType: "DEMO_RESET",
        idempotencyKey: `demo-reset-${randomToken(8)}`,
      });
      return env.demoBalance;
    });
    await this.prisma.auditLog.create({
      data: {
        actorId: userId,
        action: "demo.reset",
        entity: "Wallet",
        entityId: demo.id,
        metadata: { delta, balance },
      },
    });
    return { balance, currency: demo.currency };
  }
}