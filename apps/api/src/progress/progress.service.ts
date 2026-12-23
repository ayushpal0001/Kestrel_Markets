import { BadRequestException, Injectable } from "@nestjs/common";
import { Prisma, type UserProgress } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import {
  ACHIEVEMENTS,
  DAILY_GOALS,
  levelFromXp,
  xpForLevel,
  xpForNext,
  type AchievementDef,
  type DailyGoalDef,
} from "./progress.definitions";

type Tx = Prisma.TransactionClient;

type DailyField =
  | "tradesOpened"
  | "tradesWon"
  | "casinoRounds"
  | "casinoWins"
  | "manualCashouts"
  | "sportsBets"
  | "sportsWins"
  | "checkIns";

export type ProgressSnapshot = {
  level: number;
  xp: number;
  xpForNext: number;
  xpProgress: number;
  levelPercent: number;
  streakDays: number;
  today: string;
  checkedInToday: boolean;
  totals: {
    tradesSettled: number;
    tradesWon: number;
    casinoRounds: number;
    casinoWins: number;
    manualCashouts: number;
    sportsBets: number;
    sportsWins: number;
    checkIns: number;
    daysRewarded: number;
  };
  achievements: Array<AchievementDef & { progress: number; unlocked: boolean; unlockedAt: Date | null }>;
  dailyGoals: Array<DailyGoalDef & { progress: number; claimed: boolean }>;
  recent: Array<{ key: string; xp: number; kind: string; createdAt: Date }>;
};

const DAY_MS = 86_400_000;
const todayUtc = () => new Date().toISOString().slice(0, 10);
const dayAgo = (days: number) => new Date(Date.now() - days * DAY_MS).toISOString().slice(0, 10);

@Injectable()
export class ProgressService {
  constructor(private readonly prisma: PrismaService) {}

  async getProgress(userId: string): Promise<ProgressSnapshot> {
    return this.prisma.$transaction(async (tx) => {
      await tx.userProgress.upsert({ where: { userId }, create: { userId }, update: {} });
      return this.snapshot(tx, userId);
    });
  }

  async checkIn(userId: string): Promise<ProgressSnapshot> {
    return this.prisma.$transaction((tx) =>
      this.runAward(tx, userId, {
        key: `checkin:${todayUtc()}`,
        kind: "checkin",
        xp: 5,
        event: "checkin",
        action: "checkin",
      }),
    );
  }

  async recordAction(
    userId: string,
    input: { key: string; action: "trade" | "casino" | "sports"; refType?: string; refId?: string },
  ): Promise<ProgressSnapshot> {
    return this.prisma.$transaction((tx) =>
      this.runAward(tx, userId, {
        key: input.key,
        kind: `open:${input.action}`,
        refType: input.refType ?? input.action.toUpperCase(),
        refId: input.refId ?? null,
        xp: 0,
        event: "open",
        action: input.action,
      }),
    );
  }

  async recordSettlement(
    userId: string,
    input: {
      key: string;
      action: "trade" | "casino" | "sports";
      won: boolean;
      manualCashout?: boolean;
      refType?: string;
      refId?: string;
      xp?: number;
    },
  ): Promise<ProgressSnapshot> {
    const xp = input.xp ?? 10 + (input.won ? 5 : 0) + (input.manualCashout ? 5 : 0);
    return this.prisma.$transaction((tx) =>
      this.runAward(tx, userId, {
        key: input.key,
        kind: `settle:${input.action}`,
        refType: input.refType ?? input.action.toUpperCase(),
        refId: input.refId ?? null,
        xp,
        event: "settle",
        action: input.action,
        won: input.won,
        manualCashout: input.manualCashout,
      }),
    );
  }

  /** Instant casino games: the round is both opened and settled in one request. */
  async recordInstantRound(userId: string, input: { roundId: string; won: boolean }): Promise<ProgressSnapshot> {
    return this.prisma.$transaction(async (tx) => {
      await this.runAward(tx, userId, {
        key: `casino:${input.roundId}:open`,
        kind: "open:casino",
        refType: "CASINO_ROUND",
        refId: input.roundId,
        xp: 0,
        event: "open",
        action: "casino",
      });
      return this.runAward(tx, userId, {
        key: `casino:${input.roundId}:settle`,
        kind: "settle:casino",
        refType: "CASINO_ROUND",
        refId: input.roundId,
        xp: 10 + (input.won ? 5 : 0),
        event: "settle",
        action: "casino",
        won: input.won,
      });
    });
  }

  private async snapshot(tx: Tx, userId: string): Promise<ProgressSnapshot> {
    const today = todayUtc();
    const [progress, achievements, daily, rewards, recent] = await Promise.all([
      tx.userProgress.findUniqueOrThrow({ where: { userId } }),
      tx.userAchievement.findMany({ where: { userId } }),
      tx.dailyActivity.findUnique({ where: { userId_day: { userId, day: today } } }),
      tx.dailyGoalReward.findMany({ where: { userId, day: today }, select: { goalId: true } }),
      tx.progressEvent.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 8 }),
    ]);

    const achievementMap = new Map(achievements.map((row) => [row.achievementId, row]));
    const claimed = new Set(rewards.map((row) => row.goalId));

    return {
      level: progress.level,
      xp: progress.xp,
      xpForNext: xpForNext(progress.level),
      xpProgress: Math.max(0, progress.xp - xpForLevel(progress.level)),
      levelPercent: Math.min(1, Math.max(0, (progress.xp - xpForLevel(progress.level)) / xpForNext(progress.level))),
      streakDays: progress.streakDays,
      today,
      checkedInToday: (daily?.checkIns ?? 0) > 0,
      totals: {
        tradesSettled: progress.tradesSettled,
        tradesWon: progress.tradesWon,
        casinoRounds: progress.casinoRounds,
        casinoWins: progress.casinoWins,
        manualCashouts: progress.manualCashouts,
        sportsBets: progress.sportsBets,
        sportsWins: progress.sportsWins,
        checkIns: progress.checkIns,
        daysRewarded: progress.daysRewarded,
      },
      achievements: ACHIEVEMENTS.map((def) => {
        const row = achievementMap.get(def.id);
        return {
          ...def,
          progress: row?.progress ?? 0,
          unlocked: Boolean(row?.unlockedAt),
          unlockedAt: row?.unlockedAt ?? null,
        };
      }),
      dailyGoals: DAILY_GOALS.map((def) => ({
        ...def,
        progress: daily?.[def.metric] ?? 0,
        claimed: claimed.has(def.id),
      })),
      recent: recent.map((event) => ({ key: event.key, xp: event.xp, kind: event.kind, createdAt: event.createdAt })),
    };
  }

  private async runAward(
    tx: Tx,
    userId: string,
    input: {
      key: string;
      kind: string;
      refType?: string | null;
      refId?: string | null;
      xp: number;
      event: "open" | "settle" | "checkin";
      action: "trade" | "casino" | "sports" | "checkin";
      won?: boolean;
      manualCashout?: boolean;
    },
  ): Promise<ProgressSnapshot> {
    await tx.userProgress.upsert({ where: { userId }, create: { userId }, update: {} });
    const locked = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM "UserProgress" WHERE "userId" = ${userId} FOR UPDATE
    `;
    if (locked.length === 0) throw new BadRequestException("Progress unavailable");

    const existing = await tx.progressEvent.findFirst({ where: { userId, key: input.key } });
    if (existing) return this.snapshot(tx, userId);

    const today = todayUtc();
    const progress = await tx.userProgress.findUniqueOrThrow({ where: { userId } });
    let streakDays = progress.streakDays;
    if (progress.lastActiveDay !== today) {
      streakDays = progress.lastActiveDay === dayAgo(1) ? progress.streakDays + 1 : 1;
    }

    const awardXp = Math.max(0, Math.round(input.xp));
    const newXp = progress.xp + awardXp;
    const data: Prisma.UserProgressUpdateInput = {
      lastActiveDay: today,
      streakDays,
      xp: newXp,
      level: levelFromXp(newXp),
    };

    if (input.event === "open") {
      if (input.action === "casino") data.casinoRounds = { increment: 1 };
      if (input.action === "sports") data.sportsBets = { increment: 1 };
    } else if (input.event === "settle") {
      if (input.action === "trade") {
        data.tradesSettled = { increment: 1 };
        if (input.won) data.tradesWon = { increment: 1 };
      } else if (input.action === "casino") {
        if (input.won) data.casinoWins = { increment: 1 };
        if (input.manualCashout) data.manualCashouts = { increment: 1 };
      } else if (input.action === "sports") {
        if (input.won) data.sportsWins = { increment: 1 };
      }
    } else if (input.event === "checkin") {
      data.checkIns = { increment: 1 };
    }

    await tx.userProgress.update({ where: { userId }, data });

    if (input.event === "open") {
      if (input.action === "trade") await this.bumpDaily(tx, userId, today, { tradesOpened: 1 });
      else if (input.action === "casino") await this.bumpDaily(tx, userId, today, { casinoRounds: 1 });
      else if (input.action === "sports") await this.bumpDaily(tx, userId, today, { sportsBets: 1 });
    } else if (input.event === "settle") {
      if (input.action === "trade") {
        if (input.won) await this.bumpDaily(tx, userId, today, { tradesWon: 1 });
      } else if (input.action === "casino") {
        const fields: Partial<Record<DailyField, number>> = {};
        if (input.won) fields.casinoWins = 1;
        if (input.manualCashout) fields.manualCashouts = 1;
        if (Object.keys(fields).length > 0) await this.bumpDaily(tx, userId, today, fields);
      } else if (input.action === "sports") {
        if (input.won) await this.bumpDaily(tx, userId, today, { sportsWins: 1 });
      }
    } else if (input.event === "checkin") {
      await this.bumpDaily(tx, userId, today, { checkIns: 1 });
    }

    await tx.progressEvent.create({
      data: {
        userId,
        key: input.key,
        xp: awardXp,
        kind: input.kind,
        refType: input.refType ?? null,
        refId: input.refId ?? null,
      },
    });

    const fresh = await tx.userProgress.findUniqueOrThrow({ where: { userId } });
    await this.checkAchievements(tx, fresh);
    await this.checkDailyGoals(tx, fresh);
    return this.snapshot(tx, userId);
  }

  private async bumpDaily(tx: Tx, userId: string, day: string, fields: Partial<Record<DailyField, number>>) {
    const create: Prisma.DailyActivityCreateInput = { user: { connect: { id: userId } }, day };
    const update: Prisma.DailyActivityUpdateInput = {};
    if (fields.tradesOpened) {
      create.tradesOpened = fields.tradesOpened;
      update.tradesOpened = { increment: fields.tradesOpened };
    }
    if (fields.tradesWon) {
      create.tradesWon = fields.tradesWon;
      update.tradesWon = { increment: fields.tradesWon };
    }
    if (fields.casinoRounds) {
      create.casinoRounds = fields.casinoRounds;
      update.casinoRounds = { increment: fields.casinoRounds };
    }
    if (fields.casinoWins) {
      create.casinoWins = fields.casinoWins;
      update.casinoWins = { increment: fields.casinoWins };
    }
    if (fields.manualCashouts) {
      create.manualCashouts = fields.manualCashouts;
      update.manualCashouts = { increment: fields.manualCashouts };
    }
    if (fields.sportsBets) {
      create.sportsBets = fields.sportsBets;
      update.sportsBets = { increment: fields.sportsBets };
    }
    if (fields.sportsWins) {
      create.sportsWins = fields.sportsWins;
      update.sportsWins = { increment: fields.sportsWins };
    }
    if (fields.checkIns) {
      create.checkIns = fields.checkIns;
      update.checkIns = { increment: fields.checkIns };
    }
    await tx.dailyActivity.upsert({
      where: { userId_day: { userId, day } },
      create,
      update,
    });
  }

  private async addXp(tx: Tx, userId: string, amount: number) {
    const current = await tx.userProgress.findUniqueOrThrow({ where: { userId } });
    const xp = current.xp + Math.round(amount);
    await tx.userProgress.update({
      where: { userId },
      data: { xp, level: levelFromXp(xp) },
    });
  }

  private achievementProgress(def: AchievementDef, progress: UserProgress): number {
    switch (def.metric) {
      case "tradesSettled":
        return progress.tradesSettled;
      case "tradesWon":
        return progress.tradesWon;
      case "casinoRounds":
        return progress.casinoRounds;
      case "casinoWins":
        return progress.casinoWins;
      case "manualCashouts":
        return progress.manualCashouts;
      case "sportsBets":
        return progress.sportsBets;
      case "sportsWins":
        return progress.sportsWins;
      case "checkIns":
        return progress.checkIns;
      case "streakDays":
        return progress.streakDays;
      case "daysRewarded":
        return progress.daysRewarded;
      case "allProducts":
        return [progress.tradesSettled > 0, progress.casinoRounds > 0, progress.sportsBets > 0].filter(Boolean)
          .length;
      default:
        return 0;
    }
  }

  private async checkAchievements(tx: Tx, progress: UserProgress) {
    const rows = await tx.userAchievement.findMany({ where: { userId: progress.userId } });
    const map = new Map(rows.map((row) => [row.achievementId, row]));
    const unlocked: AchievementDef[] = [];
    let bonus = 0;

    for (const def of ACHIEVEMENTS) {
      const value = this.achievementProgress(def, progress);
      const row = map.get(def.id);
      if (!row) {
        const isUnlocked = value >= def.target;
        await tx.userAchievement.create({
          data: {
            userId: progress.userId,
            achievementId: def.id,
            progress: Math.min(value, def.target),
            unlockedAt: isUnlocked ? new Date() : null,
          },
        });
        if (isUnlocked) {
          bonus += def.xp;
          unlocked.push(def);
        }
      } else if (!row.unlockedAt && value >= def.target) {
        await tx.userAchievement.update({
          where: { id: row.id },
          data: { progress: def.target, unlockedAt: new Date() },
        });
        bonus += def.xp;
        unlocked.push(def);
      } else if (row.progress < Math.min(value, def.target)) {
        await tx.userAchievement.update({
          where: { id: row.id },
          data: { progress: Math.min(value, def.target) },
        });
      }
    }

    if (bonus === 0) return;
    await this.addXp(tx, progress.userId, bonus);
    for (const def of unlocked) {
      await tx.progressEvent.create({
        data: {
          userId: progress.userId,
          key: `achievement:${def.id}`,
          xp: def.xp,
          kind: "achievement",
          refType: "ACHIEVEMENT",
          refId: def.id,
        },
      });
    }
  }

  private async checkDailyGoals(tx: Tx, progress: UserProgress) {
    const today = todayUtc();
    const daily = await tx.dailyActivity.findUnique({
      where: { userId_day: { userId: progress.userId, day: today } },
    });
    const rewards = await tx.dailyGoalReward.findMany({
      where: { userId: progress.userId, day: today },
    });
    const claimed = new Set(rewards.map((row) => row.goalId));
    const newly = DAILY_GOALS.filter(
      (def) => !claimed.has(def.id) && (daily?.[def.metric] ?? 0) >= def.target,
    );
    if (newly.length === 0) return;

    let bonus = 0;
    for (const def of newly) {
      await tx.dailyGoalReward.create({
        data: { userId: progress.userId, day: today, goalId: def.id, xp: def.xp },
      });
      bonus += def.xp;
    }

    await this.addXp(tx, progress.userId, bonus);
    await tx.userProgress.update({
      where: { userId: progress.userId },
      data: { daysRewarded: { increment: rewards.length === 0 ? 1 : 0 } },
    });

    for (const def of newly) {
      await tx.progressEvent.create({
        data: {
          userId: progress.userId,
          key: `daily-goal:${today}:${def.id}`,
          xp: def.xp,
          kind: "daily-goal",
          refType: "DAILY_GOAL",
          refId: def.id,
        },
      });
    }
  }
}