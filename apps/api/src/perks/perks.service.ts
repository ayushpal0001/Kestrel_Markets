import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { LedgerService, microsFromDecimal } from "../ledger/ledger.service";
import { PrismaService } from "../prisma/prisma.service";

const MICROS_PER_USD = 1_000_000n;
const MICROS_PER_CENT = 10_000n;

/** Affiliate revenue share: 20% of a referee's net revenue (stakes minus payouts). */
const COMMISSION_BPS = 2_000n;
const MIN_COMMISSION_MICROS = 50_000n; // $0.05
const MAX_COMMISSION_MICROS = 100_000_000n; // $100 per day per referral

export type Period = { start: Date; end: Date };

export type Volume = {
  turnoverMicros: bigint;
  netRevenueMicros: bigint;
  trades: number;
  casinoRounds: number;
  sportsBets: number;
};

export function startOfCurrentDay(now = new Date()): Period {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return { start, end: new Date(start.getTime() + 86_400_000) };
}

export function microsToUsd(micros: bigint): string {
  return (Number(micros) / Number(MICROS_PER_USD)).toFixed(2);
}

export function microsFromCents(cents: number | null): bigint {
  return BigInt(cents ?? 0) * MICROS_PER_CENT;
}

function sumBigint(values: bigint[]): bigint {
  return values.reduce((total, value) => total + value, 0n);
}

@Injectable()
export class PerksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
  ) {}

  /** Post a credit journal and move the demo wallet; postJournal alone does not update the balance. */
  private async creditWallet(
    tx: Prisma.TransactionClient,
    input: {
      userId: string;
      amountMicros: bigint;
      type: string;
      memo: string;
      refType: string;
      refId: string;
      idempotencyKey: string;
    },
  ) {
    const journal = await this.ledger.postJournal(tx, {
      userId: input.userId,
      currency: "USD",
      type: input.type,
      memo: input.memo,
      amountMicros: input.amountMicros,
      refType: input.refType,
      refId: input.refId,
      idempotencyKey: input.idempotencyKey,
    });
    const wallet = await tx.wallet.findUnique({
      where: { userId_accountType: { userId: input.userId, accountType: "DEMO" } },
    });
    if (!wallet) throw new Error("Demo wallet not found");
    await tx.wallet.update({
      where: { id: wallet.id },
      data: { balance: { increment: new Prisma.Decimal(Number(input.amountMicros) / 1_000_000) } },
    });
    return journal;
  }

  private async volume(userId: string, period?: Period): Promise<Volume> {
    const tradeWhere: Prisma.TradeWhereInput = { userId, status: "SETTLED" };
    const casinoWhere: Prisma.CasinoRoundWhereInput = { userId, status: "SETTLED" };
    const sportsWhere: Prisma.SportsBetWhereInput = { userId, status: "SETTLED" };
    if (period) {
      const tradeWindow = { settledAt: { gte: period.start, lt: period.end } };
      const casinoWindow = { settledAt: { gte: period.start, lt: period.end } };
      const sportsWindow = { settledAt: { gte: period.start, lt: period.end } };
      Object.assign(tradeWhere, tradeWindow);
      Object.assign(casinoWhere, casinoWindow);
      Object.assign(sportsWhere, sportsWindow);
    }

    const [trades, casino, sports] = await Promise.all([
      this.prisma.trade.aggregate({ where: tradeWhere, _sum: { stake: true, payout: true }, _count: { _all: true } }),
      this.prisma.casinoRound.aggregate({ where: casinoWhere, _sum: { betCents: true, payoutCents: true }, _count: { _all: true } }),
      this.prisma.sportsBet.aggregate({ where: sportsWhere, _sum: { stake: true, payout: true }, _count: { _all: true } }),
    ]);

    const tradeStake = microsFromDecimal(trades._sum.stake ?? 0);
    const tradePayout = microsFromDecimal(trades._sum.payout ?? 0);
    const casinoStake = microsFromCents(casino._sum.betCents ?? 0);
    const casinoPayout = microsFromCents(casino._sum.payoutCents ?? 0);
    const sportsStake = microsFromDecimal(sports._sum.stake ?? 0);
    const sportsPayout = microsFromDecimal(sports._sum.payout ?? 0);

    const net = sumBigint([tradeStake - tradePayout, casinoStake - casinoPayout, sportsStake - sportsPayout]);

    return {
      turnoverMicros: sumBigint([tradeStake, casinoStake, sportsStake]),
      netRevenueMicros: net > 0n ? net : 0n,
      trades: trades._count._all,
      casinoRounds: casino._count._all,
      sportsBets: sports._count._all,
    };
  }

  private async tierFor(lifetimeTurnoverMicros: bigint): Promise<{ id: string; code: string; name: string; minTurnover: Prisma.Decimal; rateBps: number }> {
    const tiers = await this.prisma.vipTier.findMany({ where: { active: true }, orderBy: { minTurnover: "asc" } });
    let current = tiers[0] ?? null;
    for (const tier of tiers) {
      if (lifetimeTurnoverMicros >= microsFromDecimal(tier.minTurnover)) current = tier;
    }
    if (!current) throw new NotFoundException("No active VIP tier is configured");
    return current;
  }

  private async commissionFor(netRevenueMicros: bigint): Promise<bigint> {
    if (netRevenueMicros <= 0n) return 0n;
    const raw = (netRevenueMicros * COMMISSION_BPS) / 10_000n;
    const capped = BigInt(Math.min(Number(raw), Number(MAX_COMMISSION_MICROS)));
    return capped < MIN_COMMISSION_MICROS ? MIN_COMMISSION_MICROS : capped;
  }

  /**
   * Ensure the current day's rakeback accrual exists. Rakeback is credited once
   * per UTC day; later activity in the same day tops the accrual up (and the
   * ledger) without ever double-crediting the same turnover.
   */
  async ensureRakeback(userId: string, period: Period = startOfCurrentDay()) {
    return this.prisma.$transaction(async (tx) => {
      // Serialize accrual work per user so concurrent reads cannot double-credit.
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
      const [day, lifetime] = await Promise.all([this.volume(userId, period), this.volume(userId)]);
      const tier = await this.tierFor(lifetime.turnoverMicros);
      const amount = (day.turnoverMicros * BigInt(tier.rateBps)) / 10_000n;

      const existing = await tx.rakebackAccrual.findUnique({
        where: { userId_periodStart: { userId, periodStart: period.start } },
      });

      let accrual = existing;
      let topUpMicros = 0n;

      if (!existing) {
        let journalId: string | null = null;
        if (amount > 0n) {
          const journal = await this.creditWallet(tx, {
            userId,
            amountMicros: amount,
            type: "BONUS",
            memo: `Daily rakeback ${tier.code} (${tier.rateBps / 100}% of turnover)`,
            refType: "RACKEBACK",
            refId: period.start.toISOString(),
            idempotencyKey: `rakeback:${userId}:${period.start.toISOString()}`,
          });
          journalId = journal.id;
        }
        accrual = await tx.rakebackAccrual.create({
          data: {
            userId,
            periodStart: period.start,
            periodEnd: period.end,
            turnoverMicros: day.turnoverMicros,
            rateBps: tier.rateBps,
            tierCode: tier.code,
            amountMicros: amount,
            journalEntryId: journalId,
          },
        });
      } else if (amount > existing.amountMicros) {
        topUpMicros = amount - existing.amountMicros;
        const journal = await this.creditWallet(tx, {
          userId,
          amountMicros: topUpMicros,
          type: "BONUS",
          memo: `Daily rakeback top-up ${tier.code} (${tier.rateBps / 100}% of turnover)`,
          refType: "RACKEBACK",
          refId: period.start.toISOString(),
          idempotencyKey: `rakeback:${userId}:${period.start.toISOString()}:${existing.turnoverMicros}`,
        });
        accrual = await tx.rakebackAccrual.update({
          where: { id: existing.id },
          data: {
            turnoverMicros: day.turnoverMicros,
            rateBps: tier.rateBps,
            tierCode: tier.code,
            amountMicros: amount,
            journalEntryId: journal.id,
          },
        });
      }

      if (!accrual) throw new Error("Rakeback accrual was not created");
      return { accrual, topUpMicros, day, tier };
    });
  }

  /** Create the daily affiliate commission owed to a referrer for each referee's net revenue. */
  async ensureAffiliateCommissions(affiliateId: string, period: Period = startOfCurrentDay()) {
    return this.prisma.$transaction(async (tx) => {
      const code = await tx.referralCode.findUnique({ where: { userId: affiliateId } });
      if (!code) return [];
      // Serialize commission creation per affiliate so concurrent reads cannot duplicate rows.
      await tx.$queryRaw`SELECT id FROM "ReferralCode" WHERE id = ${code.id} FOR UPDATE`;
      const rewards = await tx.referralReward.findMany({
        where: { referrerId: code.id },
        select: { refereeId: true },
      });
      const refereeIds = [...new Set(rewards.map((reward) => reward.refereeId))];
      if (refereeIds.length === 0) return [];

      const referral = await tx.referral.upsert({
        where: { userId: affiliateId },
        update: {},
        create: { userId: affiliateId, code: code.code },
      });

      const created: Array<{ id: string; referralId: string; refereeId: string; amountMicros: bigint }> = [];

      for (const refereeId of refereeIds) {
        const volume = await this.volume(refereeId, period);
        const amount = await this.commissionFor(volume.netRevenueMicros);
        if (amount <= 0n) continue;

        const amountDecimal = new Prisma.Decimal(Number(amount) / Number(MICROS_PER_USD)).toDecimalPlaces(2);
        const existing = await tx.referralCommission.findUnique({
          where: {
            referralCodeId_refereeId_periodStart: {
              referralCodeId: code.id,
              refereeId,
              periodStart: period.start,
            },
          },
        });
        if (existing) {
          if (existing.status !== "PENDING") continue;
          const currentDecimal = new Prisma.Decimal(existing.amount.toString()).toDecimalPlaces(2);
          if (currentDecimal.equals(amountDecimal)) continue;
          // Late settlement activity in the same day updates the pending commission and its aggregate.
          const delta = amountDecimal.minus(currentDecimal);
          await tx.referralCommission.update({ where: { id: existing.id }, data: { amount: amountDecimal } });
          await tx.referral.update({ where: { id: referral.id }, data: { commissions: { increment: delta } } });
          continue;
        }

        const record = await tx.referralCommission.create({
          data: {
            referralCodeId: code.id,
            userId: affiliateId,
            refereeId,
            amount: amountDecimal,
            status: "PENDING",
            periodStart: period.start,
            periodEnd: period.end,
          },
        });
        await tx.referral.update({
          where: { id: referral.id },
          data: { commissions: { increment: amountDecimal } },
        });
        created.push({ id: record.id, referralId: referral.id, refereeId, amountMicros: amount });
      }

      return created;
    });
  }

  /** Pay every pending commission for one affiliate (or all when no referral is given). Idempotent. */
  async payCommissions(adminId: string, referralId?: string) {
    return this.prisma.$transaction(async (tx) => {
      const pending = await tx.referralCommission.findMany({
        where: { status: "PENDING", ...(referralId ? { referralId } : {}) },
        orderBy: { createdAt: "asc" },
      });

      let paidCount = 0;
      let paidMicros = 0n;

      for (const commission of pending) {
        if (!commission.userId) continue;
        const claimed = await tx.referralCommission.updateMany({
          where: { id: commission.id, status: "PENDING" },
          data: { status: "PAID", paidAt: new Date() },
        });
        if (claimed.count === 0) continue;

        const journal = await this.creditWallet(tx, {
          userId: commission.userId,
          amountMicros: microsFromDecimal(commission.amount),
          type: "REFERRAL_COMMISSION",
          memo: `Affiliate commission ${commission.referralCodeId} (${commission.periodStart.toISOString().slice(0, 10)})`,
          refType: "REFERRAL_COMMISSION",
          refId: commission.id,
          idempotencyKey: `affiliate-payout:${commission.id}`,
        });
        await tx.referralCommission.update({
          where: { id: commission.id },
          data: { payoutJournalId: journal.id },
        });
        await tx.referral.update({
          where: { userId: commission.userId },
          data: { commissionsPaid: { increment: commission.amount } },
        });
        paidCount += 1;
        paidMicros += microsFromDecimal(commission.amount);
      }

      return { paidCount, paidUsd: microsToUsd(paidMicros) };
    });
  }

  async loyaltySnapshot(userId: string) {
    const period = startOfCurrentDay();
    const { accrual, topUpMicros, day, tier } = await this.ensureRakeback(userId, period);
    const lifetime = await this.volume(userId);
    const allTime = await this.prisma.vipTier.findMany({ where: { active: true }, orderBy: { minTurnover: "asc" } });
    const next = allTime.find((t) => microsFromDecimal(t.minTurnover) > lifetime.turnoverMicros) ?? null;

    const recent = await this.prisma.rakebackAccrual.findMany({
      where: { userId },
      orderBy: { periodStart: "desc" },
      take: 10,
    });
    const credited = recent.reduce((total, item) => total + item.amountMicros, 0n);

    return {
      tier: {
        code: tier.code,
        name: tier.name,
        rateBps: tier.rateBps,
        rate: `${tier.rateBps / 100}%`,
        minTurnover: microsToUsd(microsFromDecimal(tier.minTurnover)),
      },
      nextTier: next
        ? {
            code: next.code,
            name: next.name,
            minTurnover: microsToUsd(microsFromDecimal(next.minTurnover)),
            remaining: microsToUsd(microsFromDecimal(next.minTurnover) - lifetime.turnoverMicros),
          }
        : null,
      lifetimeTurnover: microsToUsd(lifetime.turnoverMicros),
      today: {
        start: period.start.toISOString(),
        end: period.end.toISOString(),
        turnover: microsToUsd(day.turnoverMicros),
        accrualAmount: microsToUsd(accrual.amountMicros),
        topUp: microsToUsd(topUpMicros),
        credited: accrual.amountMicros > 0n,
        accrual: {
          id: accrual.id,
          amount: microsToUsd(accrual.amountMicros),
          turnover: microsToUsd(accrual.turnoverMicros),
          tierCode: accrual.tierCode,
          rateBps: accrual.rateBps,
          createdAt: accrual.createdAt,
        },
      },
      recent: recent.map((item) => ({
        id: item.id,
        periodStart: item.periodStart.toISOString(),
        periodEnd: item.periodEnd.toISOString(),
        tierCode: item.tierCode,
        rateBps: item.rateBps,
        turnover: microsToUsd(item.turnoverMicros),
        amount: microsToUsd(item.amountMicros),
      })),
      totals: {
        trades: lifetime.trades,
        casinoRounds: lifetime.casinoRounds,
        sportsBets: lifetime.sportsBets,
        rakebackCredited: microsToUsd(credited),
      },
    };
  }

  async affiliateSnapshot(userId: string) {
    const period = startOfCurrentDay();
    await this.ensureAffiliateCommissions(userId, period);
    const list = await this.prisma.referralCommission.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    const sum = (predicate: (c: (typeof list)[number]) => boolean) =>
      list.filter(predicate).reduce((total, c) => total + microsFromDecimal(c.amount), 0n);

    return {
      commissionRate: "20%",
      pending: microsToUsd(sum((c) => c.status === "PENDING")),
      paid: microsToUsd(sum((c) => c.status === "PAID")),
      total: microsToUsd(sum(() => true)),
      items: list.map((c) => ({
        id: c.id,
        referralCodeId: c.referralCodeId,
        refereeId: c.refereeId,
        amount: microsToUsd(microsFromDecimal(c.amount)),
        status: c.status,
        periodStart: c.periodStart.toISOString(),
        paidAt: c.paidAt?.toISOString() ?? null,
      })),
    };
  }

  async sweep() {
    const start = startOfCurrentDay().start;
    const [trades, casino, sports] = await Promise.all([
      this.prisma.trade.findMany({ where: { settledAt: { gte: start } }, select: { userId: true }, take: 500 }),
      this.prisma.casinoRound.findMany({ where: { settledAt: { gte: start } }, select: { userId: true }, take: 500 }),
      this.prisma.sportsBet.findMany({ where: { settledAt: { gte: start } }, select: { userId: true }, take: 500 }),
    ]);
    const userIds = new Set([...trades, ...casino, ...sports].map((row) => row.userId));
    if (userIds.size === 0) return { users: 0, accruals: 0, commissions: 0 };

    let accruals = 0;
    let commissions = 0;
    for (const userId of userIds) {
      try {
        await this.ensureRakeback(userId);
        accruals += 1;
      } catch {
        // A single bad account must not stop the sweep for the rest.
      }
    }
    const affiliateIds = new Set(
      (await this.prisma.referral.findMany({ where: { userId: { in: [...userIds] } }, select: { userId: true } })).map((r) => r.userId),
    );
    for (const affiliateId of affiliateIds) {
      try {
        commissions += (await this.ensureAffiliateCommissions(affiliateId)).length;
      } catch {
        // ignore per-affiliate failures
      }
    }
    return { users: userIds.size, accruals, commissions };
  }

  async redeemPromo(userId: string, code: string) {
    const normalized = (code ?? "").trim().toUpperCase();
    if (!normalized) throw new BadRequestException("Enter a promo code");

    let promoId: string | null = null;
    let promoCode: string | null = null;
    try {
      return await this.prisma.$transaction(async (tx) => {
      const promo = await tx.promoCode.findUnique({ where: { code: normalized } });
      if (!promo) throw new NotFoundException("Promo code not found");
      if (promo.type !== "WALLET_CREDIT") {
        throw new BadRequestException("This code applies to deposits, which are disabled in demo mode");
      }
      if (!promo.active) throw new BadRequestException("This code is inactive");
      if (promo.expiresAt && promo.expiresAt.getTime() <= Date.now()) throw new BadRequestException("This code has expired");
      if (promo.maxUses != null && promo.usedCount >= promo.maxUses) throw new BadRequestException("This code has reached its usage limit");

      const existing = await tx.promoRedemption.findUnique({ where: { userId_promoId: { userId, promoId: promo.id } } });
      if (existing) {
        return {
          alreadyRedeemed: true,
          code: promo.code,
          amount: microsToUsd(existing.amountMicros),
          redemptionId: existing.id,
        };
      }

      const claimed = await tx.promoCode.updateMany({
        where: { id: promo.id, ...(promo.maxUses != null ? { usedCount: { lt: promo.maxUses } } : {}) },
        data: { usedCount: { increment: 1 } },
      });
      if (claimed.count === 0) throw new BadRequestException("This code has reached its usage limit");

      const amount = microsFromDecimal(promo.value);
      if (amount <= 0n) throw new BadRequestException("This promo code has an invalid value");
      promoId = promo.id;
      promoCode = promo.code;
      const journal = await this.creditWallet(tx, {
        userId,
        amountMicros: amount,
        type: "BONUS",
        memo: `Promo code ${promo.code}`,
        refType: "PROMO",
        refId: promo.id,
        idempotencyKey: `promo:${userId}:${promo.id}`,
      });
      const redemption = await tx.promoRedemption.create({
        data: { userId, promoId: promo.id, amountMicros: amount, journalEntryId: journal.id },
      });

      return { alreadyRedeemed: false, code: promo.code, amount: microsToUsd(amount), redemptionId: redemption.id };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002" && promoId && promoCode) {
        const existing = await this.prisma.promoRedemption.findUnique({ where: { userId_promoId: { userId, promoId } } });
        if (existing) return { alreadyRedeemed: true, code: promoCode, amount: microsToUsd(existing.amountMicros), redemptionId: existing.id };
      }
      throw error;
    }
  }

  async listPromos() {
    const promos = await this.prisma.promoCode.findMany({
      where: {
        active: true,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      orderBy: { code: "asc" },
    });
    return promos.map((p) => ({
      id: p.id,
      code: p.code,
      type: p.type,
      value: p.value.toString(),
      minDeposit: p.minDeposit.toString(),
      maxUses: p.maxUses,
      usedCount: p.usedCount,
      expiresAt: p.expiresAt?.toISOString() ?? null,
    }));
  }
}