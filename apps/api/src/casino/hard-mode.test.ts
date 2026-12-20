import { describe, expect, it } from "vitest";
import { generateServerSeed, playRound, type GameParams } from "./fair";
import { assertHardModeParams } from "./hard-mode";

const SERVER = generateServerSeed();

describe("demo hard mode", () => {
  it("rejects easy casino parameters", () => {
    expect(() => assertHardModeParams("DICE", { mode: "UNDER", target: 50 })).toThrow(/hard mode/);
    expect(() => assertHardModeParams("DICE", { mode: "OVER", target: 50 })).toThrow(/hard mode/);
    expect(() => assertHardModeParams("LIMBO", { target: 2 })).toThrow(/hard mode/);
    expect(() => assertHardModeParams("MINES", { mines: 5, picks: 3 })).toThrow(/hard mode/);
    expect(() => assertHardModeParams("PLINKO", { risk: "low" })).toThrow(/hard mode/);
    expect(() => assertHardModeParams("CRASH", { autoCashout: 2 })).toThrow(/hard mode/);
  });

  it("accepts hard parameter sets", () => {
    expect(() => assertHardModeParams("DICE", { mode: "UNDER", target: 30 })).not.toThrow();
    expect(() => assertHardModeParams("DICE", { mode: "OVER", target: 70 })).not.toThrow();
    expect(() => assertHardModeParams("LIMBO", { target: 3.3 })).not.toThrow();
    expect(() => assertHardModeParams("MINES", { mines: 8, picks: 3 })).not.toThrow();
    expect(() => assertHardModeParams("PLINKO", { risk: "high" })).not.toThrow();
    expect(() => assertHardModeParams("CRASH", { autoCashout: 3.3 })).not.toThrow();
  });

  it("keeps ~70% losses on the hard parameter sets", () => {
    const cases: Array<[string, GameParams]> = [
      ["DICE", { mode: "UNDER", target: 30 }],
      ["LIMBO", { target: 3.3 }],
      ["MINES", { mines: 8, picks: 3 }],
      ["PLINKO", { risk: "high" }],
      ["CRASH", { autoCashout: 3.3 }],
    ];
    for (const [game, params] of cases) {
      let losses = 0;
      const n = 3000;
      for (let i = 0; i < n; i++) {
        if (!playRound(game as never, params, SERVER, "player", i).outcome.win) losses += 1;
      }
      const rate = losses / n;
      expect(rate, `${game} loss rate`).toBeGreaterThan(0.67);
      expect(rate, `${game} loss rate`).toBeLessThan(0.74);
    }
  });
});