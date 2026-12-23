import { createHash } from "node:crypto";
import { BadRequestException, ForbiddenException, Injectable, OnModuleInit } from "@nestjs/common";
import { Prisma, $Enums } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { LedgerService, microsFromDecimal } from "../ledger/ledger.service";
import { env } from "../config/env";
import { MarketService } from "./market.service";
import { ReferralsService } from "../referrals/referrals.service";
import { ProgressService } from "../progress/progress.service";

const MAX_EXPIRY_MS = 4 * 60 * 60 * 1000;
const microsFromDollars = (value: number) => BigInt(Math.round(value * 100)) * 1_000_000n;

/** Deterministic demo policy: ~lossRate of trades settle as losses, both directions. */
export function demoPolicyOutcome(tradeId: string, lossRate: number): "WIN" | "LOSS" {
  const hash = createHash("sha256").update(tradeId).digest();
  const bucket = hash.readUInt32BE(0) / 0xffffffff;
  return bucket < lossRate ? "LOSS" : "WIN";
}

@Injectable()
export class TradingService implements OnModuleInit {
  private sweeper?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly market: MarketService,
    private readonly ledger: LedgerService,
    private readonly referrals: ReferralsService,
    private readonly progress: ProgressService,
  ) {}

  async onModuleInit(): Promise<void> {
    this.sweeper = setInterval(() => void this.settleDue().catch(() => undefined), 1000);
    void this.settleDue().catch(() => undefined);
  }

  async onModuleDestroy(): Promise<void> {
    if (this.sweeper) clearInterval(this.sweeper);
  }

  async place(userId: string, input: any) {
    const accountType = input.accountType ?? "DEMO";
    if (accountType === "LIVE" && !env.realMoney) {
      throw new ForbiddenException("Real-money trading is disabled by feature flag");
    }

    const asset = await this.prisma.asset.findUnique({ where: { id: input.assetId } });
    if (!asset || asset.status !== "ENABLED") throw new BadRequestException("Asset is not available for trading");

    const wallet = await this.prisma.wallet.findUnique({
      where: { userId_accountType: { userId, accountType } },
    });
    if (!wallet) throw new BadRequestException("Wallet not found for this account type");

    const stake = Number(input.stake);
    if (!Number.isFinite(stake) || stake < Number(asset.minStake) || stake > Number(asset.maxStake)) {
      throw new BadRequestException(`Stake must be between ${asset.minStake} and ${asset.maxStake}`);
    }

    const now = Date.now();
    const expiryAt = input.expiryAt
      ? new Date(input.expiryAt)
      : new Date(now + (input.expirySeconds ?? 30) * 1000);
    if (Number.isNaN(expiryAt.getTime())) throw new BadRequestException("Invalid expiry");
    if (expiryAt.getTime() <= now + 1000) throw new BadRequestException("Expiry must be at least 1 second in the future");
    if (expiryAt.getTime() > now + MAX_EXPIRY_MS) throw new BadRequestException("Expiry cannot exceed 4 hours");

    const existing = await this.prisma.trade.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey: input.idempotencyKey } },
      include: { asset: true },
    });
    if (existing) return existing;

    const balance = Number(wallet.balance);
    if (balance < stake) throw new BadRequestException("Insufficient funds");

    const entryTick = await this.prisma.tick.findFirst({
      where: { assetId: asset.id },
      orderBy: { seq: "desc" },
    });
    if (!entryTick) throw new BadRequestException("Market data is warming up; try again shortly");

    try {
      const placed = await this.prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<Array<{ id: string; balance: unknown }>>`
          SELECT id, balance FROM "Wallet" WHERE id = ${wallet.id} FOR UPDATE
        `;
        if (locked.length === 0) throw new BadRequestException("Wallet not found");
        const lockedBalance = Number(String(locked[0].balance));
        if (lockedBalance < stake) throw new BadRequestException("Insufficient funds");

        const trade = await tx.trade.create({
          data: {
            userId,
            assetId: asset.id,
            accountType,
            direction: input.direction,
            stake,
            payoutRate: asset.payoutRate,
            entryPrice: entryTick.price,
            entryTickId: entryTick.id,
            expiryAt,
            idempotencyKey: input.idempotencyKey,
            priceSource: "SIMULATOR",
            policy: env.harshMode ? "DEMO_HARSH" : "MARKET",
          },
          include: { asset: true },
        });

        await tx.wallet.update({ where: { id: wallet.id }, data: { balance: lockedBalance - stake } });
        await this.ledger.postJournal(tx, {
          userId,
          currency: wallet.currency,
          type: "TRADE_STAKE",
          memo: `Trade stake ${trade.id}`,
          amountMicros: -microsFromDollars(stake),
          refType: "TRADE",
          refId: trade.id,
          idempotencyKey: `${trade.id}:debit`,
        });
        await tx.tradeEvent.create({
          data: {
            tradeId: trade.id,
            type: "PLACE",
            payload: {
              direction: input.direction,
              stake: stake.toFixed(2),
              entryPrice: entryTick.price.toString(),
              expiryAt: expiryAt.toISOString(),
            },
          },
        });
        return trade;
      });
      await this.recordActionSafely(userId, placed.id);
      return placed;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const duplicate = await this.prisma.trade.findUnique({
          where: { userId_idempotencyKey: { userId, idempotencyKey: input.idempotencyKey } },
          include: { asset: true },
        });
        if (duplicate) return duplicate;
      }
      throw error;
    }
  }

  private async recordActionSafely(userId: string, tradeId: string) {
    try {
      await this.progress.recordAction(userId, {
        key: `trade:${tradeId}:open`,
        action: "trade",
        refType: "TRADE",
        refId: tradeId,
      });
    } catch (error) {
      console.error("[progress] trade action award failed", error);
    }
  }

  async mine(userId: string, limit = 50, status?: string, assetId?: string) {
    return this.prisma.trade.findMany({
      where: {
        userId,
        ...(status ? { status: status as "OPEN" | "SETTLED" } : {}),
        ...(assetId ? { assetId } : {}),
      },
      include: { asset: true },
      orderBy: { createdAt: "desc" },
      take: Math.min(Math.max(limit, 1), 200),
    });
  }

  async one(userId: string, tradeId: string) {
    const trade = await this.prisma.trade.findFirst({
      where: { id: tradeId, userId },
      include: { asset: true },
    });
    if (!trade) throw new BadRequestException("Trade not found");
    return trade;
  }

  async settleDue(limit = 100): Promise<number> {
    const due = await this.prisma.trade.findMany({
      where: { status: "OPEN", expiryAt: { lte: new Date() } },
      orderBy: { expiryAt: "asc" },
      take: limit,
      include: { asset: true },
    });
    console.log("[settle] due", due.length);
    let settled = 0;
    for (const trade of due) {
      try {
        const ok = await this.settleOne(trade);
        if (ok) {
          settled += 1;
          console.log("[settle] settled", trade.id, trade.asset.symbol);
        } else {
          console.log("[settle] skip", trade.id, trade.status);
        }
      } catch (error) {
        console.error("[settle] error", trade.id, error instanceof Error ? error.stack : JSON.stringify(error));
      }
    }
    return settled;
  }

  private async settleOne(trade: any): Promise<boolean> {
    const ok = await this.prisma.$transaction(async (tx) => {
      const current = await tx.trade.findUnique({ where: { id: trade.id } });
      if (!current || current.status !== "OPEN") return false;

      const tick = await tx.tick.findFirst({
        where: { assetId: current.assetId },
        orderBy: { seq: "desc" },
      });
      if (!tick) return false;

      const entry = Number(current.entryPrice.toString());
      const stake = Number(current.stake.toString());
      const payoutRate = Number(current.payoutRate.toString());
      let outcome: "WIN" | "LOSS" | "TIE";
      let settlementPrice = Number(tick.price);
      if (env.harshMode) {
        const policy = demoPolicyOutcome(current.id, env.lossRate);
        const sign = current.direction === "UP" ? 1 : -1;
        const move = policy === "WIN" ? 0.0005 : -0.0005;
        settlementPrice = Number((entry * (1 + sign * move)).toFixed(8));
        outcome = policy;
      } else {
        outcome = settlementPrice > entry ? "WIN" : settlementPrice < entry ? "LOSS" : "TIE";
      }
      const payout = outcome === "WIN" ? stake * (1 + payoutRate) : outcome === "TIE" ? stake : 0;

      const updated = await tx.trade.updateMany({
        where: { id: current.id, status: "OPEN" },
        data: {
          outcome,
          settlementPrice: new Prisma.Decimal(settlementPrice),
          settledAt: new Date(),
          status: "SETTLED",
          payout,
          policy: env.harshMode ? "DEMO_HARSH" : current.policy,
        },
      });
      if (updated.count === 0) return false;

      const wallet = await tx.wallet.findUnique({
        where: { userId_accountType: { userId: current.userId, accountType: current.accountType } },
      });
      if (wallet && payout > 0) {
        const balance = Number(wallet.balance.toString()) + payout;
        await tx.wallet.update({ where: { id: wallet.id }, data: { balance } });
        await this.ledger.postJournal(tx, {
          userId: current.userId,
          currency: wallet.currency,
          type: outcome === "TIE" ? "REFUND" : "TRADE_WIN",
          memo: `Trade settlement ${current.id}`,
          amountMicros: microsFromDollars(payout),
          refType: "TRADE",
          refId: current.id,
          idempotencyKey: `${current.id}:credit`,
        });
      }

      await tx.tradeEvent.create({
        data: {
          tradeId: current.id,
          type: "SETTLED",
          payload: {
            outcome,
            settlementPrice: settlementPrice.toString(),
            payout,
            ...(env.harshMode
              ? { policy: "DEMO_HARSH", policyOutcome: outcome, marketPrice: tick.price.toString() }
              : {}),
          },
        },
      });

      await this.referrals.creditFirstSettlement(tx, current.userId);
      return true;
    });

    if (ok) await this.recordSettlementSafely(trade);
    return ok;
  }

  private async recordSettlementSafely(trade: any) {
    try {
      const settled = await this.prisma.trade.findUnique({
        where: { id: trade.id },
        select: { userId: true, outcome: true },
      });
      if (!settled) return;
      await this.progress.recordSettlement(settled.userId, {
        key: `trade:${trade.id}:settle`,
        action: "trade",
        won: settled.outcome === "WIN",
        refType: "TRADE",
        refId: trade.id,
      });
    } catch (error) {
      console.error("[progress] trade settlement award failed", error);
    }
  }
}