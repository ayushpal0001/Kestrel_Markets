import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { LedgerService, microsFromDecimal } from "../ledger/ledger.service";
import { env } from "../config/env";
import { PrismaService } from "../prisma/prisma.service";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export type ReferralSignupStatus = "NONE" | "PENDING" | "SELF" | "INVALID" | "ALREADY";

function generateReferralCode(): string {
  const values = new Uint32Array(8);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(values);
  } else {
    for (let index = 0; index < values.length; index += 1) values[index] = Math.floor(Math.random() * 0x100000000);
  }
  return Array.from(values, (value) => CODE_ALPHABET[value % CODE_ALPHABET.length]).join("");
}

@Injectable()
export class ReferralsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
  ) {}

  private async createCodeTx(tx: Prisma.TransactionClient, userId: string): Promise<string> {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const code = generateReferralCode();
      try {
        await tx.referralCode.create({ data: { userId, code } });
        return code;
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") continue;
        throw error;
      }
    }
    throw new Error("Could not generate a unique referral code");
  }

  async ensureCode(userId: string): Promise<string> {
    const existing = await this.prisma.referralCode.findUnique({ where: { userId } });
    if (existing) return existing.code;

    for (let attempt = 0; attempt < 6; attempt += 1) {
      const code = generateReferralCode();
      try {
        await this.prisma.referralCode.create({ data: { userId, code } });
        return code;
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") continue;
        throw error;
      }
    }
    throw new Error("Could not generate a unique referral code");
  }

  async attachSignup(
    tx: Prisma.TransactionClient,
    userId: string,
    code?: string,
  ): Promise<{ code: string; status: ReferralSignupStatus }> {
    const ownCode = await this.createCodeTx(tx, userId);
    if (!code) return { code: ownCode, status: "NONE" };

    const normalized = code.trim().toUpperCase();
    const referrer = await tx.referralCode.findUnique({ where: { code: normalized }, include: { user: true } });
    if (!referrer) return { code: ownCode, status: "INVALID" };
    if (referrer.userId === userId) return { code: ownCode, status: "SELF" };

    try {
      await tx.referralReward.create({
        data: {
          referrerId: referrer.id,
          refereeId: userId,
          amount: new Prisma.Decimal(env.referralReward),
        },
      });
      return { code: ownCode, status: "PENDING" };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return { code: ownCode, status: "ALREADY" };
      }
      throw error;
    }
  }

  async validate(code: string) {
    const normalized = code.trim().toUpperCase();
    const referral = await this.prisma.referralCode.findUnique({
      where: { code: normalized },
      select: { id: true },
    });
    return { valid: Boolean(referral), code: normalized };
  }

  async dashboard(userId: string) {
    const code = await this.ensureCode(userId);
    const rewards = await this.prisma.referralReward.findMany({
      where: { referrer: { userId } },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { referee: { select: { id: true } } },
    });

    const credited = rewards.filter((reward) => reward.status === "CREDITED");
    return {
      code,
      rewardAmount: Number(env.referralReward),
      rewards: rewards.map((reward) => ({
        id: reward.id,
        status: reward.status,
        amount: Number(reward.amount.toString()),
        createdAt: reward.createdAt,
        rewardedAt: reward.rewardedAt,
        refereeRef: reward.referee.id.slice(0, 8),
      })),
      pendingCount: rewards.filter((reward) => reward.status === "PENDING").length,
      creditedCount: credited.length,
      totalCredited: credited.reduce((sum, reward) => sum + Number(reward.amount.toString()), 0),
    };
  }

  async creditFirstSettlement(tx: Prisma.TransactionClient, refereeId: string): Promise<boolean> {
    if (env.realMoney) return false;

    const reward = await tx.referralReward.findFirst({
      where: { refereeId, status: "PENDING" },
      orderBy: { createdAt: "asc" },
      include: { referrer: { include: { user: true } } },
    });
    if (!reward) return false;

    const referrerWallet = await tx.wallet.findUnique({
      where: {
        userId_accountType: { userId: reward.referrer.userId, accountType: "DEMO" },
      },
    });
    if (!referrerWallet) {
      await tx.referralReward.update({ where: { id: reward.id }, data: { status: "FAILED" } });
      return false;
    }

    const claimed = await tx.referralReward.updateMany({
      where: { id: reward.id, status: "PENDING" },
      data: { status: "CREDITED", rewardedAt: new Date() },
    });
    if (claimed.count === 0) return false;

    const amount = Number(reward.amount.toString());
    const balance = Number(referrerWallet.balance.toString()) + amount;
    await tx.wallet.update({ where: { id: referrerWallet.id }, data: { balance } });
    await this.ledger.postJournal(tx, {
      userId: referrerWallet.userId,
      currency: referrerWallet.currency,
      type: "REFERRAL_REWARD",
      memo: `Referral reward ${reward.id}`,
      amountMicros: microsFromDecimal(reward.amount.toString()),
      refType: "REFERRAL_REWARD",
      refId: reward.id,
      idempotencyKey: `referral-reward-${reward.id}`,
    });
    return true;
  }
}