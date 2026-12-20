import { describe, expect, it } from "vitest";
import { demoPolicyOutcome } from "./trading.service";

describe("demo trading policy", () => {
  it("returns only WIN or LOSS", () => {
    for (const id of ["a", "b", "c", "trade-1", "trade-2"]) {
      expect(["WIN", "LOSS"]).toContain(demoPolicyOutcome(id, 0.7));
    }
  });

  it("hits ~70% losses across trade ids", () => {
    const n = 20_000;
    let losses = 0;
    for (let i = 0; i < n; i++) {
      if (demoPolicyOutcome(`trade-${i}`, 0.70) === "LOSS") losses += 1;
    }
    const rate = losses / n;
    expect(rate).toBeGreaterThan(0.68);
    expect(rate).toBeLessThan(0.72);
  });
});