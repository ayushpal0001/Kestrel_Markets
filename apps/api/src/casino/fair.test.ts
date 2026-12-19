import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  GAMES,
  playRound,
  hashServerSeed,
  generateServerSeed,
  roundHash,
  type GameParams,
} from "./fair";

const SERVER = generateServerSeed();

describe("provably fair derivations", () => {
  it("is deterministic for a seed triple", () => {
    const a = playRound("DICE", { mode: "UNDER", target: 50 }, SERVER, "player", 7);
    const b = playRound("DICE", { mode: "UNDER", target: 50 }, SERVER, "player", 7);
    expect(a.hash).toBe(b.hash);
    expect(a.outcome).toEqual(b.outcome);
  });

  it("changes the hash with the nonce", () => {
    const a = playRound("DICE", { mode: "UNDER", target: 50 }, SERVER, "player", 1);
    const b = playRound("DICE", { mode: "UNDER", target: 50 }, SERVER, "player", 2);
    expect(a.hash).not.toBe(b.hash);
  });

  it("commits the server seed with a SHA-256 hash", () => {
    expect(hashServerSeed(SERVER)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashServerSeed(SERVER)).toHaveLength(64);
  });

  it("uses the documented message format", () => {
    expect(roundHash(SERVER, "seed", 3)).toBe(
      createHmac("sha256", SERVER).update("seed:3").digest("hex"),
    );
  });
});

describe("game math", () => {
  it("Dice pays 99/winChance, which is 99% RTP at every target", () => {
    for (const mode of ["UNDER", "OVER"] as const) {
      for (const target of [2, 11, 25, 50, 75, 90, 98]) {
        const { outcome } = playRound("DICE", { mode, target }, SERVER, "s", 0);
        const winChance = mode === "UNDER" ? target : 100 - target;
        expect(outcome.detail.multiplier).toBeCloseTo(99 / winChance, 2);
        const rtp = (winChance / 100) * (outcome.detail.multiplier as number);
        expect(rtp).toBeGreaterThan(0.985);
        expect(rtp).toBeLessThan(0.995);
      }
    }
  });

  it("Dice multiplier is 99/winChance and extremes pay what the formula says", () => {
    const lowSample = Array.from({ length: 5_000 }, (_, i) =>
      playRound("DICE", { mode: "OVER", target: 98 }, SERVER, "s", i),
    ).find((r) => r.outcome.win);
    expect(lowSample).toBeDefined();
    expect(lowSample!.outcome.multiplier).toBe(49.5);
    expect(lowSample!.outcome.detail.multiplier).toBe(49.5);
    const high = playRound("DICE", { mode: "UNDER", target: 98 }, SERVER, "s", 0);
    expect(high.outcome.detail.multiplier).toBe(1.01);
    if (high.outcome.win) expect(high.outcome.multiplier).toBe(1.01);
  });

  it("Limbo pays the target multiplier and keeps ~99% RTP", () => {
    for (const target of [1.01, 1.5, 2, 5]) {
      const params: GameParams = { target };
      let won = 0;
      let wagered = 0;
      let returned = 0;
      const N = 100_000;
      for (let i = 0; i < N; i++) {
        const { outcome } = playRound("LIMBO", params, SERVER, "s", i);
        wagered += 100;
        if (outcome.win) {
          won++;
          returned += Math.floor(100 * outcome.multiplier);
        }
      }
      expect(won / N).toBeGreaterThan(0.9 / target - 0.01);
      expect(returned / wagered).toBeGreaterThan(0.98);
      expect(returned / wagered).toBeLessThan(1.01);
    }
    const highTarget = Array.from({ length: 5_000 }, (_, i) => playRound("LIMBO", { target: 500 }, SERVER, "s", i)).find(
      (r) => r.outcome.win,
    );
    expect(highTarget).toBeDefined();
    expect(highTarget!.outcome.multiplier).toBe(500);
  });

  it("Mines only wins when no picked cell contains a mine", () => {
    const { outcome } = playRound("MINES", { mines: 3, picks: 22 }, SERVER, "s", 42);
    const mineSet = new Set(outcome.detail.minePositions as number[]);
    const revealed = outcome.detail.revealed as number[];
    expect(mineSet.size).toBe(3);
    expect(revealed).toHaveLength(22);
    expect(new Set(revealed).size).toBe(22);
    if (outcome.win) {
      expect(revealed.some((i) => mineSet.has(i))).toBe(false);
      expect(outcome.multiplier).toBeGreaterThan(100);
    } else {
      expect(revealed.some((i) => mineSet.has(i))).toBe(true);
      expect(outcome.multiplier).toBe(0);
    }
  });

  it("Mines win chance matches the combinatorial probability", () => {
    const { outcome } = playRound("MINES", { mines: 5, picks: 5 }, SERVER, "s", 3);
    const winChance = outcome.detail.winChance as number;
    expect(winChance).toBeCloseTo(0.2918, 3); // C(20,5)/C(25,5)
  });

  it("Plinko stays on the 8-row board and pays from its table", () => {
    const { outcome } = playRound("PLINKO", {}, SERVER, "s", 99);
    const path = outcome.detail.path as string[];
    const rights = path.filter((p) => p === "R").length;
    expect(path).toHaveLength(8);
    expect(outcome.detail.bucket).toBe(2 * rights - 4);
    expect([0, 0.45, 1, 1.6]).toContain(outcome.multiplier);
  });

  it("Crash busts below the auto-cash-out and wins at/above it", () => {
    const won = playRound("CRASH", { autoCashout: 2 }, SERVER, "s", 1);
    const lost = playRound("CRASH", { autoCashout: 2 }, SERVER, "s", 2);
    for (const { outcome } of [won, lost]) {
      const crash = outcome.detail.crashPoint as number;
      expect(outcome.win).toBe(crash >= 2);
      if (outcome.win) expect(outcome.multiplier).toBe(2);
      else expect(outcome.multiplier).toBe(0);
    }
    expect(won.outcome.detail.crashPoint as number).toBeGreaterThan(0);
  });

  it("Crash bust probability follows 1 - 0.99/m", () => {
    for (const autoCashout of [1.5, 2, 5, 10, 100]) {
      let wins = 0;
      const N = 20_000;
      for (let i = 0; i < N; i++) {
        if (playRound("CRASH", { autoCashout }, SERVER, "s", i).outcome.win) wins++;
      }
      const observed = wins / N;
      const expected = 0.99 / autoCashout;
      expect(observed).toBeGreaterThan(expected - 0.015);
      expect(observed).toBeLessThan(expected + 0.015);
    }
  });

  it("every game has a documented RTP above 0.97", () => {
    for (const game of Object.values(GAMES)) expect(game.rtp).toBeGreaterThan(0.97);
  });
});