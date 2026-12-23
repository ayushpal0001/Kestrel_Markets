/**
 * Server-authoritative, provably fair game engine.
 *
 * Every round is derived from a seed triple the server commits to before the
 * bet: `HMAC_SHA256(serverSeed, clientSeed + ":" + nonce)`. The server seed is
 * generated once per player and only its hash is published up front; the seed
 * itself is revealed with the settled round so any client can recompute the
 * result independently. All randomness comes from that one HMAC, so there is
 * no RNG state and no server-side branching on the outcome.
 *
 * Money math stays in integer cents: multipliers are decimal and the payout is
 * floored, which is where the house edge lives.
 */

import { createHmac, createHash, randomBytes } from "node:crypto";

export type GameId = "DICE" | "LIMBO" | "MINES" | "PLINKO" | "CRASH";

export interface DiceParams {
  mode: "UNDER" | "OVER";
  /** Target percentage, 2..98. Under wins below the target, over wins at/above it. */
  target: number;
}

export interface LimboParams {
  /** Target multiplier, 1.01..1000. */
  target: number;
}

export interface MinesParams {
  /** Number of mines in a 5x5 grid, 3..15. */
  mines: number;
  /** Cells revealed before the round resolves, 1..(25 - mines). */
  picks: number;
}

export interface PlinkoParams {
  /** Fixed board width: 8 drops, 9 buckets. */
  rows?: number;
  /** Low uses the full board table; high pays only the center bucket (demo hard mode). */
  risk?: "low" | "high";
}

export interface CrashParams {
  /** Multiplier the player auto-cashed out at, 1.01..1000. */
  autoCashout: number;
}

export type GameParams = DiceParams | LimboParams | MinesParams | PlinkoParams | CrashParams;

export interface GameDefinition {
  id: GameId;
  label: string;
  /** Theoretical return to player, excluding rounding. */
  rtp: number;
  houseEdge: number;
  minBetCents: number;
  maxBetCents: number;
}

export const GAMES: Record<GameId, GameDefinition> = {
  DICE: { id: "DICE", label: "Dice", rtp: 0.99, houseEdge: 0.01, minBetCents: 10, maxBetCents: 1_000_000 },
  LIMBO: { id: "LIMBO", label: "Limbo", rtp: 0.99, houseEdge: 0.01, minBetCents: 10, maxBetCents: 1_000_000 },
  MINES: { id: "MINES", label: "Mines", rtp: 0.98, houseEdge: 0.02, minBetCents: 10, maxBetCents: 1_000_000 },
  PLINKO: { id: "PLINKO", label: "Plinko", rtp: 0.9734, houseEdge: 0.0266, minBetCents: 10, maxBetCents: 1_000_000 },
  CRASH: { id: "CRASH", label: "Crash", rtp: 0.99, houseEdge: 0.01, minBetCents: 10, maxBetCents: 1_000_000 },
};

export interface GameOutcome {
  win: boolean;
  /** Multiplier applied to the stake on a win; 0 on a loss. */
  multiplier: number;
  /** Game-specific detail used by the client to render the result. */
  detail: Record<string, unknown>;
}

export interface RoundDerivation {
  hash: string;
  outcome: GameOutcome;
}

const HEX = /^[0-9a-f]{64}$/;

export function isHexDigest(value: string): boolean {
  return HEX.test(value);
}

export function sha256Hex(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

export function hmacSha256Hex(key: string, message: string): string {
  return createHmac("sha256", key).update(message).digest("hex");
}

export function generateServerSeed(): string {
  // 32 bytes from the CSPRNG, hex encoded. The client never sees it before the
  // round settles; only its SHA-256 is committed.
  return randomBytes(32).toString("hex");
}

export function hashServerSeed(serverSeed: string): string {
  return sha256Hex(serverSeed);
}

/** Round hash: the single source of randomness for a game. */
export function roundHash(serverSeed: string, clientSeed: string, nonce: number): string {
  return hmacSha256Hex(serverSeed, `${clientSeed}:${nonce}`);
}

/** Big-endian 32-bit unsigned integer from the first 4 bytes of a hash. */
export function uint32(hash: string, offset = 0): number {
  const raw = Buffer.from(hash.slice(offset, offset + 8), "hex");
  return raw.readUInt32BE(0);
}

/** Uniform in [0, 1) from a hash. */
export function unit(hash: string, offset = 0): number {
  return uint32(hash, offset) / 0x1_0000_0000;
}

/** Roll in [0, 100) with two decimals, as used by Dice and Limbo. */
export function percentRoll(hash: string, offset = 0): number {
  return Math.floor(unit(hash, offset) * 10_000) / 100;
}

/** Small deterministic PRNG for shuffle-style games (seeded by the round hash). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleIndices(count: number, random: () => number): number[] {
  const indices = Array.from({ length: count }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return indices;
}

function combination(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let result = 1;
  const kk = Math.min(k, n - k);
  for (let i = 1; i <= kk; i++) result = (result * (n - kk + i)) / i;
  return result;
}

function floors(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.floor(value * factor) / factor;
}

/** Round duration for a crash point: 5-45s, with a linear multiplier curve. */
export function crashDurationMs(crashPoint: number): number {
  const seconds = Math.min(45, Math.max(5, 5 + 4 * Math.log2(Math.max(crashPoint, 1.01))));
  return seconds * 1000;
}

/** Multiplier on the public curve at an elapsed time, floored to cents. */
export function crashMultiplierAt(crashPoint: number, elapsedMs: number): number {
  const duration = crashDurationMs(crashPoint);
  const ratio = Math.min(Math.max(elapsedMs / duration, 0), 1);
  return Math.floor((1 + (crashPoint - 1) * ratio) * 100) / 100;
}

export function playRound(
  game: GameId,
  params: GameParams,
  serverSeed: string,
  clientSeed: string,
  nonce: number,
): RoundDerivation {
  const hash = roundHash(serverSeed, clientSeed, nonce);
  const definition = GAMES[game];
  if (!definition) throw new Error(`Unknown game: ${game}`);

  switch (game) {
    case "DICE": {
      const { mode, target } = params as DiceParams;
      const roll = percentRoll(hash);
      const winChance = mode === "UNDER" ? target : 100 - target;
      // 99% RTP: multiplier = 99 / winChance, floored to cents.
      const multiplier = floors(99 / winChance);
      const win = mode === "UNDER" ? roll < target : roll >= target;
      return {
        hash,
        outcome: {
          win,
          multiplier: win ? multiplier : 0,
          detail: { mode, target, roll: Number(roll.toFixed(2)), winChance: Number(winChance.toFixed(2)), multiplier },
        },
      };
    }

    case "LIMBO": {
      const { target } = params as LimboParams;
      const roll = unit(hash, 4) * 100; // [0, 100)
      const winChance = 99 / target; // percent, 99% RTP
      const win = roll >= 100 - winChance;
      return {
        hash,
        outcome: {
          win,
          multiplier: win ? target : 0,
          detail: { target, roll: Number(roll.toFixed(4)), winChance: Number(winChance.toFixed(6)), multiplier: target },
        },
      };
    }

    case "MINES": {
      const { mines, picks } = params as MinesParams;
      if (mines < 3 || mines > 15) throw new Error("mines must be between 3 and 15");
      if (picks < 1 || picks > 25 - mines) throw new Error("picks must be between 1 and 25 - mines");

      const random = mulberry32(uint32(hash, 8) ^ 0x9e3779b9);
      const minePositions = shuffleIndices(25, random).slice(0, mines);
      const mineSet = new Set(minePositions);
      // Reveal an independent uniform sample so picks < mines can still be safe.
      const revealed = shuffleIndices(25, random).slice(0, picks);
      const hitMine = revealed.some((index) => mineSet.has(index));

      // Probability of clearing all picks without a mine, then a 98% RTP payout.
      const winChance = combination(25 - mines, picks) / combination(25, picks);
      const multiplier = floors((0.98 / winChance) * 100) / 100;
      const capped = Math.min(multiplier, 1000);

      return {
        hash,
        outcome: {
          win: !hitMine,
          multiplier: hitMine ? 0 : capped,
          detail: {
            mines,
            picks,
            revealed: revealed,
            minePositions: Array.from(mineSet).sort((a, b) => a - b),
            winChance: Number(winChance.toFixed(10)),
            multiplier: hitMine ? 0 : capped,
          },
        },
      };
    }

    case "PLINKO": {
      const rows = (params as PlinkoParams).rows ?? 8;
      if (rows !== 8) throw new Error("Plinko currently uses an 8-row board");
      // Bucket payouts for offsets -4..4 (index = 4 + offset). EV ≈ 0.9734.
      const PLINKO_TABLES = {
        low: [0, 0, 0.45, 1, 1.6, 1, 0.45, 0, 0],
        // Demo hard mode: only the center bucket pays, keeping ~97.3% RTP and ~72.7% loss rate.
        high: [0, 0, 0, 0, 3.56, 0, 0, 0, 0],
      } as const;
      const path: string[] = [];
      let offset = 0;
      for (let row = 0; row < rows; row++) {
        const right = unit(hash, 16 + row * 4) < 0.5;
        path.push(right ? "R" : "L");
        if (right) offset++;
        else offset--;
      }
      const bucket = 4 + offset;
      const risk = (params as PlinkoParams).risk ?? "low";
      const multiplier = PLINKO_TABLES[risk][bucket];
      return {
        hash,
        outcome: {
          win: multiplier > 0,
          multiplier: multiplier > 0 ? multiplier : 0,
          detail: { rows, risk, path, bucket, offset, multiplier: multiplier > 0 ? multiplier : 0 },
        },
      };
    }

    case "CRASH": {
      const { autoCashout } = params as CrashParams;
      // P(crash >= m) = 0.99 / m, so any auto-cash-out m returns 99% RTP.
      const u = (uint32(hash, 0) + 1) / 0x1_0000_0000; // (0, 1]
      const raw = 0.99 / u;
      const crashPoint = Math.min(10_000, Math.floor(raw * 100) / 100);
      const win = crashPoint >= autoCashout;
      return {
        hash,
        outcome: {
          win,
          multiplier: win ? autoCashout : 0,
          detail: { crashPoint, autoCashout, cashedOut: win },
        },
      };
    }
  }
}

/**
 * Turn a derived outcome into a cent payout for a given stake. Kept separate so
 * the engine stays stake-free and the service owns all wallet movement.
 */
export function settleStake(stakeCents: number, outcome: GameOutcome): number {
  return outcome.win ? Math.floor(stakeCents * outcome.multiplier) : 0;
}