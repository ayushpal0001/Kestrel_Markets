import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { env } from "../config/env";
import { hashPassword, randomToken, verifyPassword } from "../auth/crypto";

const publicSelect = {
  id: true,
  email: true,
  name: true,
  country: true,
  locale: true,
  emailVerifiedAt: true,
  status: true,
  role: true,
  tier: true,
  kycStatus: true,
  totalDeposits: true,
  createdAt: true,
  wallets: true,
  settings: true,
  mfa: { select: { id: true, type: true, confirmedAt: true } },
  kycSubmission: { select: { id: true, status: true, submittedAt: true, rejectionReason: true } },
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: publicSelect });
    if (!user) throw new UnauthorizedException("User not found");
    return user;
  }

  async updateProfile(userId: string, dto: any) {
    const data: any = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.phone !== undefined) data.phone = dto.phone;
    if (dto.locale !== undefined) data.locale = dto.locale;

    if (Object.keys(data).length > 0) {
      await this.prisma.user.update({ where: { id: userId }, data });
    }
    if (dto.currency !== undefined || dto.locale !== undefined) {
      await this.prisma.userSetting.upsert({
        where: { userId },
        create: { userId, currency: dto.currency ?? "USD", locale: dto.locale ?? "en" },
        update: {
          ...(dto.currency !== undefined ? { currency: dto.currency } : {}),
          ...(dto.locale !== undefined ? { locale: dto.locale } : {}),
        },
      });
    }
    return this.me(userId);
  }

  async updateSettings(userId: string, dto: any) {
    const data: any = {};
    for (const key of [
      "theme",
      "soundEnabled",
      "oneClickTrade",
      "confirmations",
      "emailNotifications",
      "pushNotifications",
      "depositLimit",
      "dailyLossLimit",
      "sessionReminderMin",
    ]) {
      if (dto[key] !== undefined) data[key] = dto[key];
    }
    await this.prisma.userSetting.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
    return this.me(userId);
  }

  async changePassword(userId: string, currentSessionId: string, currentPassword: string, newPassword: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.passwordHash) throw new UnauthorizedException("Password login is not available for this account");
    if (!(await verifyPassword(currentPassword, user.passwordHash))) {
      throw new UnauthorizedException("Current password is incorrect");
    }
    const passwordHash = await hashPassword(newPassword);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
      this.prisma.session.updateMany({
        where: { userId, id: { not: currentSessionId } },
        data: { revokedAt: new Date() },
      }),
    ]);
    return { ok: true };
  }

  async ledger(userId: string, limit: number, before?: string) {
    const beforeDate = before ? new Date(before) : undefined;
    return this.prisma.ledgerEntry.findMany({
      where: { userId, ...(beforeDate ? { createdAt: { lt: beforeDate } } : {}) },
      orderBy: { createdAt: "desc" },
      take: Math.min(Math.max(limit, 1), 100),
    });
  }

  async trades(userId: string, limit: number, assetId?: string, status?: string) {
    return this.prisma.trade.findMany({
      where: {
        userId,
        ...(assetId ? { assetId } : {}),
        ...(status ? { status: status as "OPEN" | "SETTLED" } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: Math.min(Math.max(limit, 1), 100),
      include: { asset: { select: { symbol: true, name: true, category: true } } },
    });
  }

  async demoBalances(userId: string) {
    const wallets = await this.prisma.wallet.findMany({ where: { userId }, orderBy: { accountType: "asc" } });
    return wallets.reduce<Record<string, number>>((acc, wallet) => {
      acc[wallet.accountType] = Number(wallet.balance);
      return acc;
    }, {});
  }

  async resetDemo(userId: string) {
    const demo = await this.prisma.wallet.findUnique({
      where: { userId_accountType: { userId, accountType: "DEMO" } },
    });
    if (!demo) throw new NotFoundException("Demo wallet not found");
    const amount = env.demoBalance - Number(demo.balance);
    if (amount === 0) return { balance: demo.balance, currency: demo.currency };

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.wallet.update({ where: { id: demo.id }, data: { balance: env.demoBalance } });
      await tx.ledgerEntry.create({
        data: {
          userId,
          accountType: "DEMO",
          type: "ADJUSTMENT",
          amount,
          balanceAfter: env.demoBalance,
          idempotencyKey: `demo-reset-${randomToken(8)}`,
          refType: "DEMO_RESET",
        },
      });
      return env.demoBalance;
    });
    await this.prisma.auditLog.create({
      data: { actorId: userId, action: "demo.reset", entity: "Wallet", entityId: demo.id, metadata: { amount, balance: updated } },
    });
    return { balance: updated, currency: demo.currency };
  }
}