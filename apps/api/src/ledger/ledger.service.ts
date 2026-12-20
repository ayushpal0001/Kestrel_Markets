import { BadRequestException, HttpException, HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { randomToken } from "../auth/crypto";

const MICROS = 1_000_000n;
const REFILL_AMOUNT = 1_000n * MICROS; // 1,000 Play USD per refill
const COOLDOWN_MS = 10 * 60 * 1000;
const DAILY_MAX = 5;

export function microsFromDecimal(value: string | { toString(): string }): bigint {
  const text = value.toString();
  const match = /^(-?)(\d+)(?:\.(\d{1,6}))?$/.exec(text);
  if (!match) throw new BadRequestException("Invalid balance");
  const [, sign, whole, fraction = ""] = match;
  const padded = (fraction + "0".repeat(6)).slice(0, 6);
  const amount = BigInt(whole + padded);
  return sign === "-" ? -amount : amount;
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

type JournalWithPostings = {
  id: string;
  type: string;
  memo: string;
  createdAt: Date;
  refType: string | null;
  refId: string | null;
  userId: string | null;
  idempotencyKey: string;
  postings: Array<{
    accountId: string;
    amount: bigint;
    account: { id: string; userId: string | null; kind: string; currency: string; metadata: unknown };
  }>;
};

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

  private toLegacyEntry(
    journal: JournalWithPostings,
    balanceAfterMicros: string,
    accountIds: Set<string>,
  ) {
    const userPosting = journal.postings.find(
      (posting) => accountIds.has(posting.accountId) && posting.account.userId !== null,
    );
    const metadata = (userPosting?.account.metadata ?? {}) as { accountType?: string };
    return {
      id: journal.id,
      accountType: metadata.accountType ?? "DEMO",
      type: journal.type,
      amount: microsToNumber(userPosting?.amount ?? 0n).toFixed(2),
      balanceAfter: (Number(balanceAfterMicros) / 1_000_000).toFixed(2),
      currency: userPosting?.account.currency ?? "USD",
      refType: journal.refType,
      refId: journal.refId,
      idempotencyKey: journal.idempotencyKey,
      createdAt: journal.createdAt,
    };
  }

  /** POST a two-entry journal: the user's account and the system clearing account. */
  async postJournal(
    tx: Prisma.TransactionClient,
    input: {
      userId: string;
      currency: string;
      type: string;
      memo: string;
      amountMicros: bigint;
      refType?: string | null;
      refId?: string | null;
      idempotencyKey: string;
    },
  ) {
    const userAccount = await this.ensureUserDemoAccount(tx, input.userId, input.currency);
    const clearing = await this.ensureSystemAccount(tx, input.currency, `SYSTEM_CLEARING_${input.currency}`, "SYSTEM");
    return tx.journalEntry.create({
      data: {
        idempotencyKey: input.idempotencyKey,
        type: input.type,
        memo: input.memo,
        refType: input.refType ?? null,
        refId: input.refId ?? null,
        userId: input.userId,
        postings: {
          create: [
            { accountId: userAccount.id, amount: input.amountMicros },
            { accountId: clearing.id, amount: -input.amountMicros },
          ],
        },
      },
      include: { postings: { include: { account: true } } },
    });
  }

  /**
   * The unified ledger feed: double-entry journals only, with a running
   * balance seeded from the wallet so historical (backfilled) rows are correct.
   */
  async ledgerFeed(userId: string, limit = 20, before?: string) {
    const take = Math.min(Math.max(limit, 1), 100);
    const accounts = await this.prisma.ledgerCashAccount.findMany({ where: { userId } });
    const accountIds = new Set(accounts.map((account) => account.id));
    const wallet = await this.prisma.wallet.findUnique({
      where: { userId_accountType: { userId, accountType: "DEMO" } },
    });
    const currentBalance = wallet ? microsFromDecimal(wallet.balance) : 0n;

    const beforeDate = before ? new Date(before) : null;
    const page = beforeDate
      ? await this.prisma.journalEntry.findMany({
          where: { userId, createdAt: { lt: beforeDate } },
          include: { postings: { include: { account: true } } },
          orderBy: { createdAt: "desc" },
          take,
        })
      : await this.prisma.journalEntry.findMany({
          where: { userId },
          include: { postings: { include: { account: true } } },
          orderBy: { createdAt: "desc" },
          take,
        });

    // Everything newer than the page anchors the balance we start from.
    const anchor = page[0];
    const after = anchor
      ? await this.prisma.journalEntry.findMany({
          where: { userId, createdAt: { gt: anchor.createdAt } },
          include: { postings: { include: { account: true } } },
        })
      : [];

    const ascending = [...page].reverse();
    let running = currentBalance;
    for (const journal of after) {
      for (const posting of journal.postings) {
        if (accountIds.has(posting.accountId)) running -= posting.amount;
      }
    }
    for (const journal of page) {
      for (const posting of journal.postings) {
        if (accountIds.has(posting.accountId)) running -= posting.amount;
      }
    }
    const balanceAfter = new Map<string, string>();
    for (const journal of ascending) {
      for (const posting of journal.postings) {
        if (accountIds.has(posting.accountId)) running += posting.amount;
      }
      balanceAfter.set(journal.id, running.toString());
    }

    return page.map((journal) =>
      this.toLegacyEntry(journal as unknown as JournalWithPostings, balanceAfter.get(journal.id) ?? "0", accountIds),
    );
  }

  /** One-off migration for LedgerEntry rows written before the journal cutover. */
  async backfillLegacyEntry(entry: {
    userId: string;
    type: string;
    amount: { toString(): string };
    currency: string;
    refType: string | null;
    refId: string | null;
    idempotencyKey: string;
  }): Promise<boolean> {
    const existing = await this.prisma.journalEntry.findUnique({ where: { idempotencyKey: entry.idempotencyKey } });
    if (existing) return false;
    const amountMicros = microsFromDecimal(entry.amount);
    await this.prisma.$transaction((tx) =>
      this.postJournal(tx, {
        userId: entry.userId,
        currency: entry.currency,
        type: entry.type,
        memo: [entry.type, entry.refType, entry.refId].filter(Boolean).join(" "),
        amountMicros,
        refType: entry.refType,
        refId: entry.refId,
        idempotencyKey: entry.idempotencyKey,
      }),
    );
    return true;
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