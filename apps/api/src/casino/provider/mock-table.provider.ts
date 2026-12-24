import { randomInt } from "node:crypto";
import { env } from "../../config/env";
import type { CasinoTable, CasinoTableProvider, TableOutcome } from "./table-provider";

/**
 * Demo provider with three tables. It is explicitly a mock: outcomes come from
 * a CSPRNG weighted table, not from a third-party supplier, and the reels are
 * generated to match the paid combination. Swap in a real provider behind
 * `CasinoTableProvider` when one is contracted.
 *
 * Two distributions are available. The easy one pays 96% RTP; the hard one
 * (demo hard mode) pays about 89% and loses more often, matching the rest of
 * the demo's calibration.
 */

const SYMBOLS = ["CHERRY", "SEVEN", "LEMON", "PLUM", "BELL"] as const;

interface WeightedOutcome {
  multiplier: number;
  weight: number;
  reels: [string, string, string];
}

const EASY: WeightedOutcome[] = [
  { multiplier: 0, weight: 0.735, reels: ["LEMON", "PLUM", "BELL"] },
  { multiplier: 1.2, weight: 0.1, reels: ["PLUM", "PLUM", "BELL"] },
  { multiplier: 2, weight: 0.08, reels: ["LEMON", "LEMON", "PLUM"] },
  { multiplier: 4, weight: 0.05, reels: ["LEMON", "LEMON", "LEMON"] },
  { multiplier: 8, weight: 0.025, reels: ["CHERRY", "CHERRY", "LEMON"] },
  { multiplier: 20, weight: 0.008, reels: ["CHERRY", "CHERRY", "CHERRY"] },
  { multiplier: 60, weight: 0.002, reels: ["SEVEN", "SEVEN", "SEVEN"] },
];

const HARD: WeightedOutcome[] = [
  { multiplier: 0, weight: 0.8255, reels: ["PLUM", "BELL", "LEMON"] },
  { multiplier: 2, weight: 0.09, reels: ["LEMON", "LEMON", "PLUM"] },
  { multiplier: 4, weight: 0.05, reels: ["LEMON", "LEMON", "LEMON"] },
  { multiplier: 8, weight: 0.025, reels: ["CHERRY", "CHERRY", "LEMON"] },
  { multiplier: 20, weight: 0.008, reels: ["CHERRY", "CHERRY", "CHERRY"] },
  { multiplier: 100, weight: 0.0015, reels: ["SEVEN", "SEVEN", "SEVEN"] },
];

const TABLES: CasinoTable[] = [
  { id: "tbl-kestrel-reels", slug: "kestrel-reels", title: "Kestrel Reels", kind: "SLOTS", minBetCents: 100, maxBetCents: 1_000_000, rtp: 0.96, isActive: true },
  { id: "tbl-neon-fortunes", slug: "neon-fortunes", title: "Neon Fortunes", kind: "SLOTS", minBetCents: 100, maxBetCents: 1_000_000, rtp: 0.96, isActive: true },
  { id: "tbl-live-multiplier", slug: "live-multiplier", title: "Live Multiplier", kind: "LIVE", minBetCents: 100, maxBetCents: 1_000_000, rtp: 0.96, isActive: true },
];

function weighted(outcomes: WeightedOutcome[]): WeightedOutcome {
  const total = outcomes.reduce((sum, outcome) => sum + outcome.weight, 0);
  let roll = randomInt(0, Math.round(total * 1_000_000)) / 1_000_000;
  for (const outcome of outcomes) {
    roll -= outcome.weight;
    if (roll <= 0) return outcome;
  }
  return outcomes[outcomes.length - 1];
}

export class MockTableProvider implements CasinoTableProvider {
  listTables(): CasinoTable[] {
    const hard = env.harshMode;
    return TABLES.map((table) => ({
      ...table,
      rtp: hard ? 0.89 : table.rtp,
    }));
  }

  spin(tableId: string, _betCents: number): TableOutcome {
    const table = TABLES.find((candidate) => candidate.id === tableId);
    if (!table) throw new Error(`Unknown table ${tableId}`);

    const outcomes = env.harshMode ? HARD : EASY;
    const outcome = weighted(outcomes);
    const reels = outcome.multiplier > 0 ? outcome.reels : this.randomReels();
    return {
      win: outcome.multiplier > 0,
      multiplier: outcome.multiplier,
      detail: {
        provider: "mock",
        tableKind: table.kind,
        reels: [...reels],
        payline: outcome.multiplier,
      },
    };
  }

  private randomReels(): [string, string, string] {
    return [0, 1, 2].map(() => SYMBOLS[randomInt(0, SYMBOLS.length)]) as [string, string, string];
  }
}

/** Theoretical RTP of each weighted table, used by the unit tests. */
export const MOCK_TABLE_RTP = {
  easy: EASY.reduce((sum, outcome) => sum + outcome.weight * outcome.multiplier, 0),
  hard: HARD.reduce((sum, outcome) => sum + outcome.weight * outcome.multiplier, 0),
} as const;