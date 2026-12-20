export type SelectionOutcome = "WON" | "LOST" | "PUSH" | "VOID";
export type BetOutcome = "WON" | "LOST" | "PUSH" | "VOID";

export interface SettleInput {
  stake: number;
  totalOdds: number;
  selections: { odds: number; result: SelectionOutcome }[];
}

export interface SettleResult {
  result: BetOutcome;
  payout: number;
  effectiveOdds: number | null;
}

export interface ResolvedSelection {
  id: string;
  outcome: SelectionOutcome;
}

export const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

export function productOdds(odds: number[]): number {
  return round2(odds.reduce((product, odds) => product * odds, 1));
}

/**
 * Settle an accumulator. Any void voids the whole ticket, any loss loses it,
 * pushes are removed and the remaining winning selections reprice the ticket.
 */
export function settleBet(input: SettleInput): SettleResult {
  const selections = input.selections;
  if (selections.some((selection) => selection.result === "VOID")) {
    return { result: "VOID", payout: round2(input.stake), effectiveOdds: null };
  }
  if (selections.some((selection) => selection.result === "LOST")) {
    return { result: "LOST", payout: 0, effectiveOdds: null };
  }

  const winners = selections.filter((selection) => selection.result === "WON");
  if (winners.length === 0) {
    return { result: "PUSH", payout: round2(input.stake), effectiveOdds: null };
  }

  const effectiveOdds = productOdds(winners.map((selection) => selection.odds));
  return { result: "WON", payout: round2(input.stake * effectiveOdds), effectiveOdds };
}

/**
 * Simulated early payout. The quote uses the current combined price and a
 * 8% book margin; it is deliberately simple so the demo can explain it.
 */
export function cashOutQuote(stake: number, currentTotalOdds: number): number {
  const quote = stake * (0.92 * currentTotalOdds + 0.08);
  return round2(Math.max(0, quote));
}

type Side = "home" | "away" | "draw" | "over" | "under";

function sideOf(name: string): Side {
  const value = name.trim().toLowerCase();
  if (value.startsWith("over")) return "over";
  if (value.startsWith("under")) return "under";
  if (value.startsWith("draw")) return "draw";
  if (value.startsWith("away")) return "away";
  if (value.startsWith("home")) return "home";
  return "home";
}

/**
 * Resolve every selection of one finished event from the final score and the
 * market line. Returns a map keyed by selection id.
 */
export function resolveEventSelections(input: {
  markets: {
    id: string;
    kind: "MONEYLINE" | "HANDICAP" | "TOTAL";
    line: number | null;
    selections: { id: string; name: string }[];
  }[];
  homeScore: number;
  awayScore: number;
  eventStatus: "FINISHED" | "ABANDONED" | "CANCELLED";
}): Map<string, SelectionOutcome> {
  const resolved = new Map<string, SelectionOutcome>();
  if (input.eventStatus === "ABANDONED" || input.eventStatus === "CANCELLED") {
    for (const market of input.markets) {
      for (const selection of market.selections) resolved.set(selection.id, "VOID");
    }
    return resolved;
  }

  for (const market of input.markets) {
    const outcomes = new Map<Side, SelectionOutcome>();

    if (market.kind === "MONEYLINE") {
      const hasDraw = market.selections.some((selection) => selection.name.trim().toLowerCase() === "draw");
      if (input.homeScore === input.awayScore) {
        if (hasDraw) {
          outcomes.set("draw", "WON");
          outcomes.set("home", "LOST");
          outcomes.set("away", "LOST");
        } else {
          outcomes.set("home", "PUSH");
          outcomes.set("away", "PUSH");
        }
      } else if (input.homeScore > input.awayScore) {
        outcomes.set("home", "WON");
        outcomes.set("away", "LOST");
        outcomes.set("draw", "LOST");
      } else {
        outcomes.set("away", "WON");
        outcomes.set("home", "LOST");
        outcomes.set("draw", "LOST");
      }
    } else if (market.kind === "HANDICAP") {
      const line = market.line ?? 0;
      const homeAdjusted = input.homeScore - line;
      const awayAdjusted = input.awayScore + line;
      if (homeAdjusted === awayAdjusted) {
        outcomes.set("home", "PUSH");
        outcomes.set("away", "PUSH");
      } else if (homeAdjusted > awayAdjusted) {
        outcomes.set("home", "WON");
        outcomes.set("away", "LOST");
      } else {
        outcomes.set("away", "WON");
        outcomes.set("home", "LOST");
      }
    } else {
      const line = market.line ?? 0;
      const total = input.homeScore + input.awayScore;
      if (total === line) {
        outcomes.set("over", "PUSH");
        outcomes.set("under", "PUSH");
      } else if (total > line) {
        outcomes.set("over", "WON");
        outcomes.set("under", "LOST");
      } else {
        outcomes.set("under", "WON");
        outcomes.set("over", "LOST");
      }
    }

    for (const selection of market.selections) {
      resolved.set(selection.id, outcomes.get(sideOf(selection.name)) ?? "VOID");
    }
  }

  return resolved;
}