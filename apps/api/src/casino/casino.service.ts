import { BadRequestException, Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { LedgerService } from "../ledger/ledger.service";
import { env } from "../config/env";
import { assertHardModeParams } from "./hard-mode";
import {
  GAMES,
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

interface SeedRow {
  id: string;
  serverSeed: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
}

@Injectable()
export class CasinoService {
  constructor(private readonly prisma: PrismaService, private readonly ledger: LedgerService) {}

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
      serverSeedRevealedWithRound: true,
      previousRound: lastRound
        ? {
            id: lastRound.id,
            game: lastRound.game,
            serverSeed: lastRound.serverSeed,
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

  async placeRound(userId: string, input: {
    game: GameId;
    bet: number;
    params: GameParams;
    clientSeed?: string;
    idempotencyKey: string;
  }) {
    const definition = GAMES[input.game];
    if (!definition) throw new BadRequestException("Unknown game");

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
      return await this.prisma.$transaction(async (tx) => {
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
      });
    } catch (error) {
      if (error instanceof Error && error.message === "Insufficient funds") throw new BadRequestException("Insufficient funds");
      throw error;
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
  }, idempotent: boolean) {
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
      serverSeed: round.serverSeed,
      createdAt: round.createdAt.toISOString(),
      idempotent,
    };
    return out;
  }
}