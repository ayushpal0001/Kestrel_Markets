import { BadRequestException, Injectable, NotFoundException, OnModuleInit } from "@nestjs/common";
import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { Observable } from "rxjs";
import { PrismaService } from "../prisma/prisma.service";
import { LedgerService } from "../ledger/ledger.service";
import { ProgressService } from "../progress/progress.service";
import { env } from "../config/env";
import { assertHardModeParams, MIN_CRASH_CASHOUT } from "./hard-mode";
import { MockTableProvider } from "./provider/mock-table.provider";
import type { CasinoTable } from "./provider/table-provider";
import {
  GAMES,
  crashDurationMs,
  crashMultiplierAt,
  generateServerSeed,
  hashServerSeed,
  playRound,
  settleStake,
  type GameId,
  type GameOutcome,
  type GameParams,
  type PlinkoParams,
} from "./fair";

const DEMO = "DEMO" as const;

function playerLabel(userId: string): string {
  return `P-${createHash("sha256").update(userId).digest("hex").slice(0, 6).toUpperCase()}`;
}

interface SeedRow {
  id: string;
  serverSeed: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
}

interface CrashRoundRow {
  id: string;
  userId: string;
  game: string;
  betCents: number;
  payoutCents: number;
  multiplier: number;
  won: boolean;
  result: Prisma.JsonValue;
  clientSeed: string;
  nonce: number;
  serverSeed: string;
  serverSeedHash: string;
  idempotencyKey: string;
  createdAt: Date;
  status: "RUNNING" | "SETTLED";
  startedAt: Date | null;
  crashPoint: number | null;
  autoCashout: number | null;
  settledAt: Date | null;
}

@Injectable()
export class CasinoService implements OnModuleInit {
  private readonly sweeper?: ReturnType<typeof setInterval>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly progress: ProgressService,
    private readonly tableProvider: MockTableProvider,
  ) {
    this.sweeper = setInterval(() => void this.settleStaleCrashRounds().catch(() => undefined), 30_000);
      }

      async onModuleInit() {
        // Keep the catalog rows present so table rounds always have a valid table
        // relation, including in a freshly migrated database.
        for (const table of this.tableProvider.listTables()) {
          await this.prisma.casinoTable.upsert({
            where: { slug: table.slug },
            update: {
              title: table.title,
              kind: table.kind,
              minBetCents: table.minBetCents,
              maxBetCents: table.maxBetCents,
              rtp: table.rtp,
              isActive: table.isActive,
            },
            create: {
              id: table.id,
              slug: table.slug,
              title: table.title,
              kind: table.kind,
              minBetCents: table.minBetCents,
              maxBetCents: table.maxBetCents,
              rtp: table.rtp,
              isActive: table.isActive,
            },
          });
        }
      }

  private async ensureSeed(userId: string, clientSeed?: string): Promise<SeedRow> {
    const existing = await this.prisma.casinoSeed.findUnique({ where: { userId } });
    if (!existing) {
      const serverSeed = generateServerSeed();
      const created = await this.prisma.casinoSeed.create({
        data: {
          userId,
          serverSeed,
          serverSeedHash: hashServerSeed(serverSeed),
          clientSeed: clientSeed ?? "",
        },
      });
      return { id: created.id, serverSeed: created.serverSeed, serverSeedHash: created.serverSeedHash, clientSeed: created.clientSeed, nonce: 0 };
    }
    if (clientSeed && clientSeed !== existing.clientSeed) {
      // A new client seed restarts the nonce, as on most provably fair sites.
      const updated = await this.prisma.casinoSeed.update({
        where: { id: existing.id },
        data: { clientSeed, nonce: 0 },
      });
      return { id: updated.id, serverSeed: updated.serverSeed, serverSeedHash: updated.serverSeedHash, clientSeed: updated.clientSeed, nonce: 0 };
    }
    return { id: existing.id, serverSeed: existing.serverSeed, serverSeedHash: existing.serverSeedHash, clientSeed: existing.clientSeed, nonce: existing.nonce };
  }

  async provablyFair(userId: string) {
    const seed = await this.prisma.casinoSeed.findUnique({ where: { userId } });
    const lastRound = await this.prisma.casinoRound.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
    return {
      algorithm: "HMAC-SHA256",
      message: "${clientSeed}:${nonce}",
      serverSeedHash: seed?.serverSeedHash ?? null,
      clientSeed: seed?.clientSeed ?? "",
      nonce: seed?.nonce ?? 0,
      serverSeedRevealedWithRound: lastRound ? lastRound.status === "SETTLED" : true,
      previousRound: lastRound
        ? {
            id: lastRound.id,
            game: lastRound.game,
            serverSeed: lastRound.status === "SETTLED" ? lastRound.serverSeed : "",
            clientSeed: lastRound.clientSeed,
            nonce: lastRound.nonce,
            serverSeedHash: lastRound.serverSeedHash,
          }
        : null,
    };
  }

  async history(userId: string, limit = 20) {
    const take = Math.min(Math.max(Math.trunc(Number(limit) || 20), 1), 100);
    const rounds = await this.prisma.casinoRound.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take,
    });
    return rounds.map((round) => this.serializeRound(round, false));
  }

  async tables(): Promise<CasinoTable[]> {
    return this.tableProvider.listTables();
  }

  async tableHistory(userId: string, tableId: string, limit = 20) {
    const take = Math.min(Math.max(Math.trunc(Number(limit) || 20), 1), 100);
    const rounds = await this.prisma.casinoTableRound.findMany({
      where: { userId, tableId },
      orderBy: { createdAt: "desc" },
      take,
    });
    return rounds.map((round) => this.serializeTableRound(round, false));
  }

  async playTable(userId: string, tableId: string, bet: number, idempotencyKey: string) {
    const table = this.tableProvider.listTables().find((candidate) => candidate.id === tableId && candidate.isActive);
    if (!table) throw new NotFoundException("Table not found");

    const betCents = Math.round(bet * 100);
    if (betCents < table.minBetCents || betCents > table.maxBetCents) {
      throw new BadRequestException(
        `Bet must be between $${(table.minBetCents / 100).toFixed(2)} and $${(table.maxBetCents / 100).toFixed(2)}`,
      );
    }

    const existing = await this.prisma.casinoTableRound.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey } },
    });
    if (existing) return this.serializeTableRound(existing, true);

    const outcome = this.tableProvider.spin(table.id, betCents);
    const payoutCents = Math.floor(betCents * outcome.multiplier);

    try {
      const round = await this.prisma.$transaction(async (tx) => {
        const lockedWallets = await tx.$queryRaw<Array<{ id: string; balance: unknown }>>`
          SELECT id, balance FROM "Wallet"
          WHERE "userId" = ${userId} AND "accountType" = ${DEMO}::"AccountType"
          FOR UPDATE
        `;
        if (lockedWallets.length === 0) throw new BadRequestException("Wallet not found");

        const balanceCents = Math.round(Number(lockedWallets[0].balance) * 100);
        if (balanceCents < betCents) throw new BadRequestException("Insufficient funds");

        const created = await tx.casinoTableRound.create({
          data: {
            tableId: table.id,
            userId,
            betCents,
            payoutCents,
            multiplier: outcome.multiplier,
            won: outcome.win,
            result: outcome.detail as Prisma.InputJsonValue,
            idempotencyKey,
          },
        });

        await tx.wallet.update({
          where: { id: lockedWallets[0].id },
          data: { balance: new Prisma.Decimal(balanceCents - betCents + payoutCents).div(100) },
        });

        await this.ledger.postJournal(tx, {
          userId,
          currency: "USD",
          type: "CASINO_STAKE",
          memo: `Table stake ${table.title}`,
          amountMicros: -BigInt(betCents) * 10_000n,
          refType: "CASINO_TABLE_ROUND",
          refId: created.id,
          idempotencyKey: `${created.id}:stake`,
        });

        if (payoutCents > 0) {
          await this.ledger.postJournal(tx, {
            userId,
            currency: "USD",
            type: "CASINO_WIN",
            memo: `Table win ${table.title}`,
            amountMicros: BigInt(payoutCents) * 10_000n,
            refType: "CASINO_TABLE_ROUND",
            refId: created.id,
            idempotencyKey: `${created.id}:win`,
          });
        }

        return created;
      });

      try {
        await this.progress.recordSettlement(userId, {
          key: `table:${round.id}:settle`,
          action: "casino",
          won: outcome.win,
          refType: "CASINO_TABLE_ROUND",
          refId: round.id,
        });
      } catch (error) {
        console.error("[progress] table settlement award failed", error);
      }

      return this.serializeTableRound(round, false);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const replay = await this.prisma.casinoTableRound.findUnique({
          where: { userId_idempotencyKey: { userId, idempotencyKey } },
        });
        if (replay) return this.serializeTableRound(replay, true);
      }
      if (error instanceof Error && error.message === "Insufficient funds") throw new BadRequestException("Insufficient funds");
      throw error;
    }
  }

  /** Recent settled activity across classic rounds and table rounds, with masked player labels. */
  async feed(limit = 20) {
    const take = Math.min(Math.max(Math.trunc(Number(limit) || 20), 1), 50);
    const [rounds, tableRounds] = await Promise.all([
      this.prisma.casinoRound.findMany({
        where: { status: "SETTLED" },
        orderBy: { createdAt: "desc" },
        take,
        include: { user: { select: { id: true } } },
      }),
      this.prisma.casinoTableRound.findMany({
        orderBy: { createdAt: "desc" },
        take,
        include: { user: { select: { id: true } }, table: { select: { slug: true, title: true } } },
      }),
    ]);

    const items = [
      ...rounds.map((round) => ({
        id: round.id,
        kind: "game" as const,
        game: round.game,
        tableSlug: null as string | null,
        tableTitle: null as string | null,
        betCents: round.betCents,
        payoutCents: round.payoutCents,
        multiplier: round.multiplier,
        won: round.won,
        player: playerLabel(round.userId),
        createdAt: round.createdAt,
      })),
      ...tableRounds.map((round) => ({
        id: round.id,
        kind: "table" as const,
        game: "TABLE" as const,
        tableSlug: round.table.slug,
        tableTitle: round.table.title,
        betCents: round.betCents,
        payoutCents: round.payoutCents,
        multiplier: round.multiplier,
        won: round.won,
        player: playerLabel(round.userId),
        createdAt: round.createdAt,
      })),
    ]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, take);

    return items.map((item) => ({
      id: item.id,
      kind: item.kind,
      game: item.game,
      tableSlug: item.tableSlug,
      tableTitle: item.tableTitle,
      bet: item.betCents / 100,
      payout: item.payoutCents / 100,
      multiplier: Math.round(item.multiplier * 100) / 100,
      won: item.won,
      player: item.player,
      createdAt: item.createdAt.toISOString(),
    }));
  }

  private serializeTableRound(
    round: {
      id: string;
      tableId: string;
      betCents: number;
      payoutCents: number;
      multiplier: number;
      won: boolean;
      result: unknown;
      createdAt: Date;
      idempotencyKey: string;
    },
    idempotent: boolean,
  ) {
    return {
      id: round.id,
      tableId: round.tableId,
      bet: round.betCents / 100,
      payout: round.payoutCents / 100,
      multiplier: Math.round(round.multiplier * 100) / 100,
      won: round.won,
      result: round.result,
      createdAt: round.createdAt.toISOString(),
      idempotent,
    };
  }

  async placeRound(userId: string, input: {
    game: GameId;
    bet: number;
    params: GameParams;
    clientSeed?: string;
    idempotencyKey: string;
  }) {
    const definition = GAMES[input.game];
    if (!definition) throw new BadRequestException("Unknown game");
    if (input.game === "CRASH") {
      throw new BadRequestException("Crash is played live; use POST /casino/crash");
    }

    const existing = await this.prisma.casinoRound.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey: input.idempotencyKey } },
    });
    if (existing) return this.serializeRound(existing, true);

    const betCents = Math.round(input.bet * 100);
    if (betCents < definition.minBetCents || betCents > definition.maxBetCents) {
      throw new BadRequestException(
        `Bet must be between $${(definition.minBetCents / 100).toFixed(2)} and $${(definition.maxBetCents / 100).toFixed(2)}`,
      );
    }

    // Demo hard mode defaults Plinko to its high-risk table; the client may opt into
    // high explicitly, but low is rejected by assertHardModeParams.
    const plinko = input.game === "PLINKO" ? (input.params as PlinkoParams) : null;
    const params: GameParams = plinko && env.harshMode && plinko.risk === undefined
      ? { ...plinko, risk: "high" }
      : input.params;
    assertHardModeParams(input.game, params, env.harshMode);

    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const lockedSeeds = await tx.$queryRaw<Array<Omit<SeedRow, "id"> & { id: string }>>`
          SELECT id, "serverSeed", "serverSeedHash", "clientSeed", nonce
          FROM "CasinoSeed"
          WHERE "userId" = ${userId}
          FOR UPDATE
        `;
        let seed: SeedRow | null = lockedSeeds[0] ?? null;

        if (!seed) {
          const serverSeed = generateServerSeed();
          const created = await tx.casinoSeed.create({
            data: {
              userId,
              serverSeed,
              serverSeedHash: hashServerSeed(serverSeed),
              clientSeed: input.clientSeed ?? "",
            },
          });
          seed = { id: created.id, serverSeed: created.serverSeed, serverSeedHash: created.serverSeedHash, clientSeed: created.clientSeed, nonce: 0 };
        } else if (input.clientSeed && input.clientSeed !== seed.clientSeed) {
          const updated = await tx.casinoSeed.update({
            where: { id: seed.id },
            data: { clientSeed: input.clientSeed, nonce: 0 },
          });
          seed = { id: updated.id, serverSeed: updated.serverSeed, serverSeedHash: updated.serverSeedHash, clientSeed: updated.clientSeed, nonce: 0 };
        }

        if (!seed) throw new BadRequestException("Casino seed not available");

        const derivation = playRound(input.game, params, seed.serverSeed, seed.clientSeed, seed.nonce);
        const payoutCents = settleStake(betCents, derivation.outcome);

        const lockedWallets = await tx.$queryRaw<Array<{ id: string; balance: unknown }>>`
          SELECT id, balance FROM "Wallet"
          WHERE "userId" = ${userId} AND "accountType" = ${DEMO}::"AccountType"
          FOR UPDATE
        `;
        if (lockedWallets.length === 0) throw new BadRequestException("Wallet not found");

        const balanceCents = Math.round(Number(lockedWallets[0].balance) * 100);
        if (balanceCents < betCents) throw new BadRequestException("Insufficient funds");

        const newBalanceCents = balanceCents - betCents + payoutCents;
        await tx.wallet.update({
          where: { id: lockedWallets[0].id },
          data: { balance: new Prisma.Decimal(newBalanceCents).div(100) },
        });

        const round = await tx.casinoRound.create({
          data: {
            userId,
            game: input.game,
            betCents,
            payoutCents,
            multiplier: derivation.outcome.multiplier,
            won: derivation.outcome.win,
            result: derivation.outcome.detail as Prisma.InputJsonValue,
                        clientSeed: seed.clientSeed,
                        nonce: seed.nonce,
                        serverSeedHash: seed.serverSeedHash,
                        serverSeed: seed.serverSeed,
                        settledAt: new Date(),
                        idempotencyKey: input.idempotencyKey,
          },
        });

        await this.ledger.postJournal(tx, {
          userId,
          currency: "USD",
          type: "CASINO_STAKE",
          memo: `Casino stake ${input.game}`,
          amountMicros: -BigInt(betCents) * 10_000n,
          refType: "CASINO_ROUND",
          refId: round.id,
          idempotencyKey: `${round.id}:stake`,
        });

        if (payoutCents > 0) {
          await this.ledger.postJournal(tx, {
            userId,
            currency: "USD",
            type: "CASINO_WIN",
            memo: `Casino win ${input.game}`,
            amountMicros: BigInt(payoutCents) * 10_000n,
            refType: "CASINO_ROUND",
            refId: round.id,
            idempotencyKey: `${round.id}:win`,
          });
        }

        await tx.casinoSeed.update({ where: { id: seed.id }, data: { nonce: { increment: 1 } } });

        const final = await tx.casinoRound.findUnique({ where: { id: round.id } });
        if (!final) throw new BadRequestException("Round not found");
        return this.serializeRound(final, false);
      }) as any;
      await this.recordInstantRoundSafely(userId, result.id, result.won);
      return result;
    } catch (error) {
      if (error instanceof Error && error.message === "Insufficient funds") throw new BadRequestException("Insufficient funds");
      throw error;
    }
  }

  async startCrash(userId: string, input: { bet: number; autoCashout: number; clientSeed?: string; idempotencyKey: string }) {
    const existing = await this.prisma.casinoRound.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey: input.idempotencyKey } },
    });
    if (existing) return this.serializeRound(existing, true);

    const definition = GAMES.CRASH;
    const betCents = Math.round(input.bet * 100);
    if (betCents < definition.minBetCents || betCents > definition.maxBetCents) {
      throw new BadRequestException(
        `Bet must be between $${(definition.minBetCents / 100).toFixed(2)} and $${(definition.maxBetCents / 100).toFixed(2)}`,
      );
    }
    assertHardModeParams("CRASH", { autoCashout: input.autoCashout }, env.harshMode);

    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const lockedSeeds = await tx.$queryRaw<Array<Omit<SeedRow, "id"> & { id: string }>>`
          SELECT id, "serverSeed", "serverSeedHash", "clientSeed", nonce
          FROM "CasinoSeed"
          WHERE "userId" = ${userId}
          FOR UPDATE
        `;
        let seed: SeedRow | null = lockedSeeds[0] ?? null;

        if (!seed) {
          const serverSeed = generateServerSeed();
          const created = await tx.casinoSeed.create({
            data: {
              userId,
              serverSeed,
              serverSeedHash: hashServerSeed(serverSeed),
              clientSeed: input.clientSeed ?? "",
            },
          });
          seed = { id: created.id, serverSeed: created.serverSeed, serverSeedHash: created.serverSeedHash, clientSeed: created.clientSeed, nonce: 0 };
        } else if (input.clientSeed && input.clientSeed !== seed.clientSeed) {
          const updated = await tx.casinoSeed.update({
            where: { id: seed.id },
            data: { clientSeed: input.clientSeed, nonce: 0 },
          });
          seed = { id: updated.id, serverSeed: updated.serverSeed, serverSeedHash: updated.serverSeedHash, clientSeed: updated.clientSeed, nonce: 0 };
        }

        if (!seed) throw new BadRequestException("Casino seed not available");

        const derivation = playRound("CRASH", { autoCashout: input.autoCashout }, seed.serverSeed, seed.clientSeed, seed.nonce);
        const crashPoint = (derivation.outcome.detail as { crashPoint: number }).crashPoint;
        const startedAt = new Date();

        const lockedWallets = await tx.$queryRaw<Array<{ id: string; balance: unknown }>>`
          SELECT id, balance FROM "Wallet"
          WHERE "userId" = ${userId} AND "accountType" = ${DEMO}::"AccountType"
          FOR UPDATE
        `;
        if (lockedWallets.length === 0) throw new BadRequestException("Wallet not found");

        const balanceCents = Math.round(Number(lockedWallets[0].balance) * 100);
        if (balanceCents < betCents) throw new BadRequestException("Insufficient funds");

        await tx.wallet.update({
          where: { id: lockedWallets[0].id },
          data: { balance: new Prisma.Decimal(balanceCents - betCents).div(100) },
        });

        const round = await tx.casinoRound.create({
          data: {
            userId,
            game: "CRASH",
            betCents,
            payoutCents: 0,
            multiplier: 1,
            won: false,
            result: {
              status: "running",
              autoCashout: input.autoCashout,
              startedAt: startedAt.toISOString(),
            },
            clientSeed: seed.clientSeed,
            nonce: seed.nonce,
            serverSeedHash: seed.serverSeedHash,
            serverSeed: seed.serverSeed,
            idempotencyKey: input.idempotencyKey,
            status: "RUNNING",
            startedAt,
            crashPoint,
            autoCashout: input.autoCashout,
          },
        });

        await this.ledger.postJournal(tx, {
          userId,
          currency: "USD",
          type: "CASINO_STAKE",
          memo: "Casino stake Crash",
          amountMicros: -BigInt(betCents) * 10_000n,
          refType: "CASINO_ROUND",
          refId: round.id,
          idempotencyKey: `${round.id}:stake`,
        });

        await tx.casinoSeed.update({ where: { id: seed.id }, data: { nonce: { increment: 1 } } });

        const final = await tx.casinoRound.findUnique({ where: { id: round.id } });
        if (!final) throw new BadRequestException("Round not found");
        return this.serializeRound(final, false);
      }) as any;
      await this.recordActionSafely(userId, result.id);
      return result;
    } catch (error) {
      if (error instanceof Error && error.message === "Insufficient funds") throw new BadRequestException("Insufficient funds");
      throw error;
    }
  }

  async currentCrash(userId: string) {
    const round = await this.prisma.casinoRound.findFirst({
      where: { userId, game: "CRASH", status: "RUNNING" },
      orderBy: { startedAt: "desc" },
    });
    if (!round) throw new NotFoundException("No active round");
    // Reuse the live view so a reload gets the same multiplier and no seed.
    return this.getCrash(userId, round.id);
  }

  async getCrash(userId: string, id: string) {
    const round = await this.prisma.casinoRound.findFirst({ where: { id, userId } });
    if (!round) throw new NotFoundException("Round not found");
    if (round.status === "RUNNING") {
      const elapsed = Date.now() - round.startedAt!.getTime();
      const durationMs = crashDurationMs(round.crashPoint!);
      if (elapsed >= durationMs) return this.settleCrash(userId, round.id);
      // Live view for reconnects/polling: the current multiplier, still no seed.
      const multiplier = 1 + (round.crashPoint! - 1) * Math.min(elapsed / durationMs, 1);
      return { ...this.serializeRound(round, false), multiplier: Math.floor(multiplier * 100) / 100 };
    }
    return this.serializeRound(round, false);
  }

  private async settleCrashRow(
    tx: Prisma.TransactionClient,
    userId: string,
    round: CrashRoundRow,
    payoutCents: number,
    won: boolean,
    multiplier: number,
    result: Prisma.InputJsonValue,
  ) {
    const updated = await tx.casinoRound.update({
      where: { id: round.id },
      data: {
        status: "SETTLED",
        settledAt: new Date(),
        won,
        payoutCents,
        multiplier,
        result,
      },
    });

    if (payoutCents > 0) {
      const lockedWallets = await tx.$queryRaw<Array<{ id: string; balance: unknown }>>`
        SELECT id, balance FROM "Wallet"
        WHERE "userId" = ${userId} AND "accountType" = ${DEMO}::"AccountType"
        FOR UPDATE
      `;
      if (lockedWallets.length === 0) throw new BadRequestException("Wallet not found");
      const balanceCents = Math.round(Number(lockedWallets[0].balance) * 100);
      await tx.wallet.update({
        where: { id: lockedWallets[0].id },
        data: { balance: new Prisma.Decimal(balanceCents + payoutCents).div(100) },
      });
      await this.ledger.postJournal(tx, {
        userId,
        currency: "USD",
        type: "CASINO_WIN",
        memo: "Casino win Crash",
        amountMicros: BigInt(payoutCents) * 10_000n,
        refType: "CASINO_ROUND",
        refId: round.id,
        idempotencyKey: `${round.id}:win`,
      });
    }

    return updated;
  }

  /** Settle a RUNNING round with its deterministic auto cash-out / bust result. */
  private async settleCrashAuto(tx: Prisma.TransactionClient, userId: string, round: CrashRoundRow) {
    const derivation = playRound(
      "CRASH",
      { autoCashout: round.autoCashout! },
      round.serverSeed,
      round.clientSeed,
      round.nonce,
    );
    const payout = settleStake(round.betCents, derivation.outcome);
    const detail = derivation.outcome.detail as Record<string, unknown>;
    return this.settleCrashRow(
      tx,
      userId,
      round,
      payout,
      derivation.outcome.win,
      derivation.outcome.multiplier,
      { ...detail, status: derivation.outcome.win ? "cashed" : "busted" },
    );
  }

  async settleCrash(userId: string, roundId: string) {
    const outcome = (await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<CrashRoundRow[]>`
        SELECT *
        FROM "CasinoRound"
        WHERE id = ${roundId} AND "userId" = ${userId}
        FOR UPDATE
      `;
      const round = locked[0];
      if (!round) throw new NotFoundException("Round not found");
      if (round.status === "SETTLED") return { round: this.serializeRound(round, true), awarded: false };
      const updated = await this.settleCrashAuto(tx, userId, round);
      return { round: this.serializeRound(updated, false), awarded: true };
    }) as any);
    if (outcome.awarded) {
      const result = outcome.round.result as { cashOutMultiplier?: number } | null;
      await this.recordSettlementSafely(userId, roundId, outcome.round.won, Boolean(result?.cashOutMultiplier));
    }
    return outcome.round;
  }

  /**
   * Cash a RUNNING round out at the current public multiplier. The payout is
   * floored at the client-visible tick, the seed/crash point stays committed,
   * and the request is idempotent: a second call returns the settled round.
   */
  async cashoutCrash(userId: string, roundId: string) {
    const outcome = (await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<CrashRoundRow[]>`
        SELECT *
        FROM "CasinoRound"
        WHERE id = ${roundId} AND "userId" = ${userId}
        FOR UPDATE
      `;
      const round = locked[0];
      if (!round) throw new NotFoundException("Round not found");
      if (round.status === "SETTLED") return { round: this.serializeRound(round, true), awarded: false };

      const cashOutAt = new Date();
      const elapsed = cashOutAt.getTime() - round.startedAt!.getTime();
      if (elapsed >= crashDurationMs(round.crashPoint!)) {
        return { round: this.serializeRound(await this.settleCrashAuto(tx, userId, round), false), awarded: true };
      }

      const multiplier = crashMultiplierAt(round.crashPoint!, elapsed);
      if (multiplier >= round.autoCashout!) {
        // The auto target was reached; settle through the normal path so the
        // payout is exactly the target even if the tick had not fired yet.
        return { round: this.serializeRound(await this.settleCrashAuto(tx, userId, round), false), awarded: true };
      }
      if (env.harshMode && multiplier < MIN_CRASH_CASHOUT) {
        throw new BadRequestException(
          `Demo hard mode: manual cash-out must be at least ${MIN_CRASH_CASHOUT.toFixed(2)}x.`,
        );
      }
      if (multiplier < 1.01) {
        throw new BadRequestException("Wait for the multiplier to move above 1.00x before cashing out.");
      }

      const updated = await this.settleCrashRow(
        tx,
        userId,
        round,
        Math.floor(round.betCents * multiplier),
        true,
        multiplier,
        {
          status: "cashed",
          crashPoint: round.crashPoint,
          autoCashout: round.autoCashout,
          cashOutMultiplier: multiplier,
          cashOutAt: cashOutAt.toISOString(),
          cashedOut: true,
        },
      );
      return { round: this.serializeRound(updated, false), awarded: true };
    }) as any);
    if (outcome.awarded) {
      const result = outcome.round.result as { cashOutMultiplier?: number } | null;
      await this.recordSettlementSafely(userId, roundId, outcome.round.won, Boolean(result?.cashOutMultiplier));
    }
    return outcome.round;
  }

  private async recordInstantRoundSafely(userId: string, roundId: string, won: boolean) {
    try {
      await this.progress.recordInstantRound(userId, { roundId, won });
    } catch (error) {
      console.error("[progress] casino instant round award failed", error);
    }
  }

  private async recordActionSafely(userId: string, roundId: string) {
    try {
      await this.progress.recordAction(userId, {
        key: `casino:${roundId}:open`,
        action: "casino",
        refType: "CASINO_ROUND",
        refId: roundId,
      });
    } catch (error) {
      console.error("[progress] casino action award failed", error);
    }
  }

  private async recordSettlementSafely(userId: string, roundId: string, won: boolean, manualCashout: boolean) {
    try {
      await this.progress.recordSettlement(userId, {
        key: `casino:${roundId}:settle`,
        action: "casino",
        won,
        manualCashout,
        refType: "CASINO_ROUND",
        refId: roundId,
      });
    } catch (error) {
      console.error("[progress] casino settlement award failed", error);
    }
  }

  /** Live multiplier ticks for one round. Settles the round at the target or bust. */
  streamCrash(userId: string, id: string): Observable<{ data: unknown }> {
    return new Observable((observer) => {
      let active = true;
      const timer = setInterval(() => {
        if (!active) return;
        void (async () => {
          try {
            const round = await this.prisma.casinoRound.findFirst({ where: { id, userId } });
            if (!round) {
              active = false;
              observer.error(new NotFoundException("Round not found"));
              return;
            }
            if (round.status === "SETTLED") {
              active = false;
              observer.next({ data: this.serializeRound(round, false) });
              observer.complete();
              clearInterval(timer);
              return;
            }

            const elapsed = Date.now() - round.startedAt!.getTime();
            const durationMs = crashDurationMs(round.crashPoint!);
            const ratio = Math.min(elapsed / durationMs, 1);
            const multiplier = 1 + (round.crashPoint! - 1) * ratio;

            if (elapsed >= durationMs || multiplier >= round.autoCashout!) {
              const settled = await this.settleCrash(userId, round.id);
              active = false;
              observer.next({ data: settled });
              observer.complete();
              clearInterval(timer);
              return;
            }

            observer.next({
              data: {
                id: round.id,
                status: "RUNNING",
                multiplier: Math.floor(multiplier * 100) / 100,
                autoCashout: round.autoCashout,
                bet: round.betCents / 100,
              },
            });
          } catch (error) {
            active = false;
            observer.error(error);
            clearInterval(timer);
          }
        })();
      }, 100);

      return () => {
        active = false;
        clearInterval(timer);
      };
    });
  }

  private async settleStaleCrashRounds() {
    const rounds = await this.prisma.casinoRound.findMany({
      where: { game: "CRASH", status: "RUNNING" },
      orderBy: { startedAt: "asc" },
      take: 50,
    });
    for (const round of rounds) {
      if (!round.startedAt) continue;
      const age = Date.now() - round.startedAt.getTime();
      const durationMs = crashDurationMs(round.crashPoint ?? 1.01);
      if (age < durationMs) continue;
      await this.settleCrash(round.userId, round.id).catch(() => undefined);
    }
  }

  private serializeRound(round: {
    id: string;
    game: string;
    betCents: number;
    payoutCents: number;
    multiplier: number;
    won: boolean;
    result: unknown;
    clientSeed: string;
    nonce: number;
    serverSeedHash: string;
    serverSeed: string;
    createdAt: Date;
    idempotencyKey: string;
    status: "RUNNING" | "SETTLED";
    startedAt: Date | null;
    crashPoint: number | null;
    autoCashout: number | null;
    settledAt: Date | null;
  }, idempotent: boolean) {
    const running = round.status === "RUNNING";
    const out: Record<string, unknown> = {
      id: round.id,
      game: round.game,
      bet: round.betCents / 100,
      payout: round.payoutCents / 100,
      multiplier: round.multiplier,
      won: round.won,
      result: round.result,
      clientSeed: round.clientSeed,
      nonce: round.nonce,
      serverSeedHash: round.serverSeedHash,
      // The server seed is revealed only with the settled round; exposing it
      // while a round is running would let the client derive the crash point.
      serverSeed: running ? "" : round.serverSeed,
      createdAt: round.createdAt.toISOString(),
      status: round.status,
      startedAt: (round.startedAt ?? round.createdAt).toISOString(),
      autoCashout: round.autoCashout,
      // The crash point stays hidden until the round settles; ticks reveal it
      // progressively and the final result commits it.
      crashPoint: running ? null : round.crashPoint,
      settledAt: round.settledAt ? round.settledAt.toISOString() : null,
      idempotent,
    };
    return out;
  }
}