import { describe, expect, it } from "vitest";
import {
  cashOutQuote,
  productOdds,
  resolveEventSelections,
  settleBet,
  type SelectionOutcome,
} from "./sports.engine";

const market = (
  id: string,
  kind: "MONEYLINE" | "HANDICAP" | "TOTAL",
  line: number | null,
  names: string[],
) => ({ id, kind, line, selections: names.map((name) => ({ id: `${id}:${name}`, name })) });

describe("settleBet", () => {
  it("pays a single winner at its locked odds", () => {
    expect(settleBet({ stake: 10, totalOdds: 2.5, selections: [{ odds: 2.5, result: "WON" }] })).toEqual({
      result: "WON",
      payout: 25,
      effectiveOdds: 2.5,
    });
  });

  it("loses a single selection", () => {
    expect(settleBet({ stake: 10, totalOdds: 1.9, selections: [{ odds: 1.9, result: "LOST" }] })).toEqual({
      result: "LOST",
      payout: 0,
      effectiveOdds: null,
    });
  });

  it("refunds a push", () => {
    expect(settleBet({ stake: 10, totalOdds: 3.2, selections: [{ odds: 3.2, result: "PUSH" }] })).toEqual({
      result: "PUSH",
      payout: 10,
      effectiveOdds: null,
    });
  });

  it("voids the whole ticket when any selection voids", () => {
    expect(
      settleBet({
        stake: 10,
        totalOdds: 4.5,
        selections: [
          { odds: 1.9, result: "WON" },
          { odds: 2.35, result: "VOID" },
        ],
      }).payout,
    ).toBe(10);
  });

  it("reprices an accumulator after pushes", () => {
    const result = settleBet({
      stake: 10,
      totalOdds: 4.32,
      selections: [
        { odds: 1.8, result: "WON" },
        { odds: 2.4, result: "PUSH" },
        { odds: 1.0, result: "WON" },
      ],
    });
    expect(result.result).toBe("WON");
    expect(result.effectiveOdds).toBe(1.8);
    expect(result.payout).toBe(18);
  });

  it("loses an accumulator when one selection loses", () => {
    const result = settleBet({
      stake: 10,
      totalOdds: 5.0,
      selections: [
        { odds: 2.1, result: "WON" },
        { odds: 2.4, result: "LOST" },
      ],
    });
    expect(result).toEqual({ result: "LOST", payout: 0, effectiveOdds: null });
  });
});

describe("cashOutQuote", () => {
  it("prices a combined ticket with a book margin", () => {
    expect(cashOutQuote(10, 2)).toBe(19.2);
  });

  it("never returns a negative quote", () => {
    expect(cashOutQuote(10, 0)).toBe(0.8);
  });
});

describe("productOdds", () => {
  it("rounds combined odds to two decimals", () => {
    expect(productOdds([1.8, 2.4, 1.9])).toBe(8.21);
  });
});

describe("resolveEventSelections", () => {
  const markets = [
    market("m1", "MONEYLINE", null, ["Home", "Draw", "Away"]),
    market("m2", "HANDICAP", 1.5, ["Home -1.5", "Away +1.5"]),
    market("m3", "TOTAL", 2.5, ["Over 2.5", "Under 2.5"]),
  ];

  it("resolves a 3-way match, handicap and total", () => {
    const resolved = resolveEventSelections({
      markets,
      homeScore: 2,
      awayScore: 1,
      eventStatus: "FINISHED",
    });
    const outcomes: Record<string, SelectionOutcome> = Object.fromEntries(resolved);
    expect(outcomes["m1:Home"]).toBe("WON");
    expect(outcomes["m1:Away"]).toBe("LOST");
    expect(outcomes["m2:Home -1.5"]).toBe("LOST"); // 0.5 < 2.5
    expect(outcomes["m2:Away +1.5"]).toBe("WON");
    expect(outcomes["m3:Over 2.5"]).toBe("WON"); // 3 > 2.5
  });

  it("pushes two-way moneyline and whole-line totals on a draw", () => {
    const twoWay = [market("m1", "MONEYLINE", null, ["Home", "Away"]), market("m2", "TOTAL", 2, ["Over 2", "Under 2"])];
    const resolved = resolveEventSelections({
      markets: twoWay,
      homeScore: 1,
      awayScore: 1,
      eventStatus: "FINISHED",
    });
    const outcomes: Record<string, SelectionOutcome> = Object.fromEntries(resolved);
    expect(outcomes["m1:Home"]).toBe("PUSH");
    expect(outcomes["m1:Away"]).toBe("PUSH");
    expect(outcomes["m2:Over 2"]).toBe("PUSH");
  });

  it("voids every selection when the event is abandoned", () => {
    const resolved = resolveEventSelections({
      markets,
      homeScore: 1,
      awayScore: 0,
      eventStatus: "ABANDONED",
    });
    expect(resolved.size).toBe(7);
    expect([...resolved.values()].every((outcome) => outcome === "VOID")).toBe(true);
  });
});