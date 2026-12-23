/**
 * Client-side counterpart of the API's provably-fair engine.
 *
 * The web app never decides an outcome, but it must be able to recompute one
 * from the revealed server seed to prove the API didn't tamper. Keep the
 * derivation in sync with `apps/api/src/casino/fair.ts`; the verification test
 * in the casino panel compares every round.
 */

export type GameId = "DICE" | "LIMBO" | "MINES" | "PLINKO" | "CRASH";

export interface DiceParams {
  mode: "UNDER" | "OVER";
  target: number;
}

export interface LimboParams {
  target: number;
}

export interface MinesParams {
  mines: number;
  picks: number;
}

export interface PlinkoParams {
  rows?: number;
  risk?: "low" | "high";
}

export interface CrashParams {
  autoCashout: number;
}

export type GameParams = DiceParams | LimboParams | MinesParams | PlinkoParams | CrashParams;

export interface DerivedOutcome {
  win: boolean;
  multiplier: number;
  detail: Record<string, unknown>;
}

export function hexToUint32(hash: string, offset = 0): number {
  // Unsigned: the server reads the first four bytes big-endian as uint32.
  return parseInt(hash.slice(offset, offset + 8), 16) >>> 0;
}

export function unit(hash: string, offset = 0): number {
  return hexToUint32(hash, offset) / 0x1_0000_0000;
}

export function percentRoll(hash: string, offset = 0): number {
  return Math.floor(unit(hash, offset) * 10_000) / 100;
}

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

const PLINKO_TABLE = [0, 0, 0.45, 1, 1.6, 1, 0.45, 0, 0];

async function hmacSha256Hex(key: string, message: string): Promise<string> {
  const keyCrypto = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", keyCrypto, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function deriveRound(
  game: GameId,
  params: GameParams,
  serverSeed: string,
  clientSeed: string,
  nonce: number,
): Promise<DerivedOutcome> {
  const hash = await hmacSha256Hex(serverSeed, `${clientSeed}:${nonce}`);
  return deriveFromHash(game, params, hash, serverSeed, clientSeed, nonce);
}

function deriveFromHash(
  game: GameId,
  params: GameParams,
  hash: string,
  _serverSeed: string,
  _clientSeed: string,
  _nonce: number,
): DerivedOutcome {
  switch (game) {
    case "DICE": {
      const { mode, target } = params as DiceParams;
      const roll = percentRoll(hash);
      const winChance = mode === "UNDER" ? target : 100 - target;
      const multiplier = floors(99 / winChance);
      const win = mode === "UNDER" ? roll < target : roll >= target;
      return { win, multiplier: win ? multiplier : 0, detail: { mode, target, roll, winChance, multiplier } };
    }
    case "LIMBO": {
      const { target } = params as LimboParams;
      const roll = unit(hash, 4) * 100;
      const winChance = 99 / target;
      const win = roll >= 100 - winChance;
      return { win, multiplier: win ? target : 0, detail: { target, roll, winChance, multiplier: target } };
    }
    case "MINES": {
      const { mines, picks } = params as MinesParams;
      const random = mulberry32(hexToUint32(hash, 8) ^ 0x9e3779b9);
      const positions = shuffleIndices(25, random);
      const mineSet = new Set(positions.slice(0, mines));
      const revealed = positions.slice(0, picks);
      const hitMine = revealed.some((index) => mineSet.has(index));
      const winChance = combination(25 - mines, picks) / combination(25, picks);
      const multiplier = Math.min(floors((0.98 / winChance) * 100) / 100, 1000);
      return {
        win: !hitMine,
        multiplier: hitMine ? 0 : multiplier,
        detail: {
          mines,
          picks,
          revealed,
          minePositions: Array.from(mineSet).sort((a, b) => a - b),
          winChance,
          multiplier: hitMine ? 0 : multiplier,
        },
      };
    }
    case "PLINKO": {
      const rows = ((params as PlinkoParams).rows ?? 8) as 8;
      if (rows !== 8) throw new Error("Plinko currently uses an 8-row board");
      const path: string[] = [];
      let offset = 0;
      for (let row = 0; row < rows; row++) {
        const right = unit(hash, 16 + row * 4) < 0.5;
        path.push(right ? "R" : "L");
        if (right) offset++;
        else offset--;
      }
      const bucket = 4 + offset;
      const multiplier = PLINKO_TABLE[bucket];
      return {
        win: multiplier > 0,
        multiplier: multiplier > 0 ? multiplier : 0,
        detail: { rows, path, bucket, offset, multiplier: multiplier > 0 ? multiplier : 0 },
      };
    }
    case "CRASH": {
      const { autoCashout } = params as CrashParams;
      const u = (hexToUint32(hash, 0) + 1) / 0x1_0000_0000;
      const crashPoint = Math.min(10_000, Math.floor((0.99 / u) * 100) / 100);
      const win = crashPoint >= autoCashout;
      return { win, multiplier: win ? autoCashout : 0, detail: { crashPoint, autoCashout, cashedOut: win } };
    }
  }
}

export function payoutFor(bet: number, multiplier: number): number {
  if (multiplier <= 0) return 0;
  // The server floors the payout in cents; doing the same here avoids a
  // floating-point product like 10 * 3.43 = 34.2999... flooring to 34.29.
  return Math.floor(Math.round(bet * 100) * multiplier) / 100;
}

/** Same curve as the API: 5-45s, linear from 1.00x to the crash point. */
export function crashDurationMs(crashPoint: number): number {
  const seconds = Math.min(45, Math.max(5, 5 + 4 * Math.log2(Math.max(crashPoint, 1.01))));
  return seconds * 1000;
}

export function crashMultiplierAt(crashPoint: number, elapsedMs: number): number {
  const duration = crashDurationMs(crashPoint);
  const ratio = Math.min(Math.max(elapsedMs / duration, 0), 1);
  return Math.floor((1 + (crashPoint - 1) * ratio) * 100) / 100;
}

export interface Verification {
  valid: boolean;
  expected: DerivedOutcome;
  seedHashMatches: boolean;
}

/** Recompute a settled round from its revealed seed and check the commitment. */
export async function verifyRound(round: {
  game: GameId;
  params: GameParams;
  serverSeed: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  won: boolean;
  multiplier: number;
  payout: number;
  bet: number;
  result?: Record<string, unknown>;
  startedAt?: string | null;
}): Promise<Verification> {
  const result = round.result ?? {};
  // A manual cash-out settles at the live multiplier, not at the auto target.
  // Verify that multiplier against the public curve at the recorded time and
  // check the round had not busted before it.
  const manualCashout =
    result.status === "cashed" && typeof result.cashOutMultiplier === "number";
  const params: GameParams = manualCashout
    ? { autoCashout: Number(result.cashOutMultiplier) }
    : round.params;
  const [outcome, seedHash] = await Promise.all([
    deriveRound(round.game, params, round.serverSeed, round.clientSeed, round.nonce),
    sha256Hex(round.serverSeed),
  ]);
  const expectedPayout = payoutFor(round.bet, outcome.multiplier);
  let valid =
    seedHash === round.serverSeedHash &&
    outcome.win === round.won &&
    Math.abs(outcome.multiplier - round.multiplier) < 1e-9 &&
    Math.abs(expectedPayout - round.payout) < 0.001;

  if (manualCashout) {
    const crashPoint = Number((outcome.detail as { crashPoint: number }).crashPoint);
    const cashOutMultiplier = Number(result.cashOutMultiplier);
    const startedAt = round.startedAt ? Date.parse(round.startedAt) : NaN;
    const cashOutAt = Date.parse(String(result.cashOutAt));
    const curve = crashMultiplierAt(crashPoint, cashOutAt - startedAt);
    valid =
      valid &&
      Math.abs(curve - cashOutMultiplier) < 1e-9 &&
      crashPoint >= cashOutMultiplier - 1e-9;
  }

  return {
    valid,
    expected: outcome,
    seedHashMatches: seedHash === round.serverSeedHash,
  };
}

/** Display-only quote; the server remains authoritative. */
export function quoteMultiplier(game: GameId, params: GameParams): number {
  switch (game) {
    case "DICE": {
      const { mode, target } = params as DiceParams;
      const winChance = mode === "UNDER" ? target : 100 - target;
      return floors(99 / winChance);
    }
    case "LIMBO":
      return (params as LimboParams).target;
    case "MINES": {
      const { mines, picks } = params as MinesParams;
      const winChance = combination(25 - mines, picks) / combination(25, picks);
      return Math.min(floors((0.98 / winChance) * 100) / 100, 1000);
    }
    case "PLINKO":
      return 0;
    case "CRASH":
      return (params as CrashParams).autoCashout;
  }
}

export function winChance(game: GameId, params: GameParams): number | null {
  switch (game) {
    case "DICE": {
      const { mode, target } = params as DiceParams;
      return mode === "UNDER" ? target : 100 - target;
    }
    case "LIMBO":
      return 99 / (params as LimboParams).target;
    case "MINES": {
      const { mines, picks } = params as MinesParams;
      return (combination(25 - mines, picks) / combination(25, picks)) * 100;
    }
    case "PLINKO":
      return null;
    case "CRASH":
      return null;
  }
}