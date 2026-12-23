import { BadRequestException } from "@nestjs/common";
import type { GameId, GameParams } from "./fair";

/**
 * Demo hard-mode guard.
 *
 * The casino stays provably fair: this only restricts the player-facing
 * parameters so a typical round loses ~70% of the time. It never touches the
 * seed, the HMAC derivation, or the payout formula. Plinko high risk pays only
 * the center bucket (~72.7% loss); Mines 8/3 clears at ~29.6% win.
 */
const MAX_WIN_CHANCE = 30;
const MIN_LIMBO_TARGET = 99 / MAX_WIN_CHANCE; // 3.3
export const MIN_CRASH_CASHOUT = 99 / MAX_WIN_CHANCE; // 3.3
const MINES_MAX_WIN_CHANCE = 0.296; // 8 mines / 3 picks = 29.57%

function combination(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let result = 1;
  const kk = Math.min(k, n - k);
  for (let i = 1; i <= kk; i++) result = (result * (n - kk + i)) / i;
  return result;
}

function minesWinChance(mines: number, picks: number): number {
  return combination(25 - mines, picks) / combination(25, picks);
}

export function assertHardModeParams(game: GameId, params: GameParams, harshMode = true): void {
  if (!harshMode) return;

  switch (game) {
    case "DICE": {
      const { mode, target } = params as { mode: "UNDER" | "OVER"; target: number };
      const winChance = mode === "UNDER" ? target : 100 - target;
      if (winChance > MAX_WIN_CHANCE) {
        throw new BadRequestException(
          `Demo hard mode: Dice win chance must be ${MAX_WIN_CHANCE}% or less (Under target 2-30, Over target 70-98).`,
        );
      }
      return;
    }
    case "LIMBO": {
      const { target } = params as { target: number };
      if (target < MIN_LIMBO_TARGET) {
        throw new BadRequestException(
          `Demo hard mode: Limbo target must be at least ${MIN_LIMBO_TARGET.toFixed(2)}x (about 30% win chance).`,
        );
      }
      return;
    }
    case "MINES": {
      const { mines, picks } = params as { mines: number; picks: number };
      if (minesWinChance(mines, picks) > MINES_MAX_WIN_CHANCE) {
        throw new BadRequestException(
          "Demo hard mode: Mines needs a high-risk layout (for example 8 mines and 3 picks, about 29.6% win chance).",
        );
      }
      return;
    }
    case "PLINKO": {
      const { risk } = params as { risk?: "low" | "high" };
      if (risk === "low") {
        throw new BadRequestException("Demo hard mode: Plinko requires high risk (center bucket only).");
      }
      return;
    }
    case "CRASH": {
      const { autoCashout } = params as { autoCashout: number };
      if (autoCashout < MIN_CRASH_CASHOUT) {
        throw new BadRequestException(
          `Demo hard mode: Crash auto cash-out must be at least ${MIN_CRASH_CASHOUT.toFixed(2)}x (about 30% win chance).`,
        );
      }
      return;
    }
  }
}