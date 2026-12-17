import { BadRequestException, HttpException, HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { randomToken } from "../auth/crypto";

const MICROS = 1_000_000n;
const REFILL_AMOUNT = 1_000n * MICROS; // 1,000 Play USD per refill
const COOLDOWN_MS = 10 * 60 * 1000;
const DAILY_MAX = 5;

function microsFromDecimal(value: string | { toString(): string }): bigint {
  const text = value.toString();
  if (!/^\d+(\.\d{1,6})?$/.test(text)) throw new BadRequestException("Invalid balance");
  const [whole, fraction = ""] = text.split(".");
  const padded = (fraction + "0".repeat(6)).slice(0, 6);
  return BigInt(whole + padded);
}

function decimalFromMicros(amount: bigint): string {
  const negative = amount < 0n;
  const abs = negative ? -amount : amount;
  const whole = abs / MICROS;
  const frac = (abs % MICROS).toString().padStart(6, "0").slice(0, 2);
  return `${negative ? "-" : ""}${whole}.${frac}`;
}

function microsToNumber(amount: bigint): number {
  return Number(amount) / 1_000_000;
}

@Injectable()
export class LedgerService {
  constructor(private readonly prisma: PrismaService) {}

  private async ensureUserDemoAccount(tx: any, userId: string, currency = "USD") {
    const code = `USER_DEMO_${userId}_${currency}`;
    const existing = await tx.ledgerCashAccount.findUnique({ where: { code } });
    if (existing) return existing;
    return tx.ledgerCashAccount.create({
      data: {
        code,
        userId,
        kind: "USER",
        currency,
        normalSide: "DEBIT",
        metadata: { accountType: "DEMO" },
      },
    });
  }

  private async ensureSystemAccount(tx: any, currency: string, code: string, kind: "SYSTEM" | "INTERNAL") {
    const existing = await tx.ledgerCashAccount.findUnique({ where: { code } });
    if (existing) return existing;
    return tx.ledgerCashAccount.create({
      data: { code, kind, currency, normalSide: "CREDIT" },
    });
  }

  async refill(userId: string, idempotencyKey?: string) {
    const key = idempotencyKey ?? `demo-refill-${randomToken(20)}`;
    const existing = await this.prisma.journalEntry.findUnique({
      where: { idempotencyKey: key },
      include: { postings: { include: { account: true } } },
    });
    if (existing) return this.formatJournal(existing);

    return this.prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.findUnique({
        where: { userId_accountType: { userId, accountType: "DEMO" } },
      });
      if (!wallet) throw new NotFoundException("Demo wallet not found");

      const sinceCooldown = new Date(Date.now() - COOLDOWN_MS);
      const last = await tx.simRefill.findFirst({
        where: { userId, createdAt: { gte: sinceCooldown } },
        orderBy: { createdAt: "desc" },
      });
      if (last) {
        throw new HttpException("Please wait before refilling the simulation balance.", HttpStatus.TOO_MANY_REQUESTS);
      }

      const dayStart = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const todayCount = await tx.simRefill.count({ where: { userId, createdAt: { gte: dayStart } } });
      if (todayCount >= DAILY_MAX) throw new HttpException("Daily simulation refill limit reached", HttpStatus.TOO_MANY_REQUESTS);

      const userAccount = await this.ensureUserDemoAccount(tx, userId, wallet.currency);
      const clearing = await this.ensureSystemAccount(tx, wallet.currency, `SYSTEM_CLEARING_${wallet.currency}`, "SYSTEM");

      const refill = await tx.simRefill.create({
        data: { userId, amountMicros: REFILL_AMOUNT },
      });

      const journal = await tx.journalEntry.create({
        data: {
          idempotencyKey: key,
          type: "DEMO_REFILL",
          memo: `Simulation refill ${microsToNumber(REFILL_AMOUNT)} ${wallet.currency}`,
          userId,
          refType: "SIM_REFILL",
          refId: refill.id,
          postings: {
            create: [
              { accountId: userAccount.id, amount: REFILL_AMOUNT },
              { accountId: clearing.id, amount: -REFILL_AMOUNT },
            ],
          },
        },
        include: { postings: { include: { account: true } } },
      });

      const balance = await tx.wallet.update({
        where: { id: wallet.id },
        data: { balance: { increment: decimalFromMicros(REFILL_AMOUNT) } },
      });

      return {
        balance: balance.balance.toString(),
        currency: wallet.currency,
        journal: this.formatJournal(journal),
        refillsToday: todayCount + 1,
        cooldownUntil: new Date(Date.now() + COOLDOWN_MS).toISOString(),
      };
    });
  }

  async walletLedger(userId: string, limit = 20) {
    const take = Math.min(Math.max(limit, 1), 100);
    const accounts = await this.prisma.ledgerCashAccount.findMany({ where: { userId } });
    const accountIds = new Set(accounts.map((account) => account.id));

    const journals = await this.prisma.journalEntry.findMany({
      where: { userId },
      include: { postings: { include: { account: true } } },
      orderBy: { createdAt: "asc" },
    });

    const wallet = await this.prisma.wallet.findUnique({
      where: { userId_accountType: { userId, accountType: "DEMO" } },
    });
    const currentBalance = wallet ? microsFromDecimal(wallet.balance) : 0n;

    let totalNew = 0n;
    for (const journal of journals) {
      for (const posting of journal.postings) {
        if (!accountIds.has(posting.accountId)) continue;
        totalNew += posting.amount;
      }
    }

    // New journals may start after a legacy balance was already credited.
    // Seed the running balance from the wallet so historical rows still show
    // the user's real balance rather than only the amount posted since cutover.
    let running = currentBalance - totalNew;
    const balanceAfter = new Map<string, string>();
    for (const journal of journals) {
      for (const posting of journal.postings) {
        if (!accountIds.has(posting.accountId)) continue;
        running += posting.amount;
      }
      balanceAfter.set(journal.id, running.toString());
    }

    return journals.slice(-take).reverse().map((journal) => ({
      id: journal.id,
      type: journal.type,
      memo: journal.memo,
      createdAt: journal.createdAt,
      refType: journal.refType,
      refId: journal.refId,
      balanceAfter: balanceAfter.get(journal.id) ?? "0",
      postings: journal.postings
        .filter((posting) => accountIds.has(posting.accountId))
        .map((posting) => ({
          accountId: posting.accountId,
          accountCode: posting.account.code,
          currency: posting.account.currency,
          amountMicros: posting.amount.toString(),
          amount: microsToNumber(posting.amount),
        })),
    }));
  }

  private formatJournal(journal: any) {
    return {
      id: journal.id,
      type: journal.type,
      memo: journal.memo,
      createdAt: journal.createdAt,
      refType: journal.refType,
      refId: journal.refId,
      postings: journal.postings.map((posting: any) => ({
        accountId: posting.accountId,
        accountCode: posting.account.code,
        currency: posting.account.currency,
        amountMicros: posting.amount.toString(),
        amount: microsToNumber(posting.amount),
      })),
    };
  }
}