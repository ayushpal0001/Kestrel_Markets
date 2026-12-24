import { describe, expect, it } from "vitest";
import { MOCK_TABLE_RTP, MockTableProvider } from "./mock-table.provider";

describe("mock table provider", () => {
  it("pays the calibrated RTP for each distribution", () => {
    expect(MOCK_TABLE_RTP.easy).toBeCloseTo(0.96, 6);
    expect(MOCK_TABLE_RTP.hard).toBeCloseTo(0.89, 6);
  });

  it("lists three active tables with sane bet bounds", () => {
    const provider = new MockTableProvider();
    const tables = provider.listTables();
    expect(tables).toHaveLength(3);
    for (const table of tables) {
      expect(table.id.length).toBeGreaterThan(0);
      expect(table.slug.length).toBeGreaterThan(0);
      expect(["SLOTS", "LIVE"]).toContain(table.kind);
      expect(table.minBetCents).toBeGreaterThan(0);
      expect(table.maxBetCents).toBeGreaterThan(table.minBetCents);
      expect(table.rtp).toBeGreaterThan(0.8);
      expect(table.isActive).toBe(true);
    }
  });

  it("returns a valid outcome and reels for every spin", () => {
    const provider = new MockTableProvider();
    for (const table of provider.listTables()) {
      for (let i = 0; i < 200; i += 1) {
        const outcome = provider.spin(table.id, 1000);
        expect(outcome.multiplier).toBeGreaterThanOrEqual(0);
        expect(outcome.multiplier).toBeLessThanOrEqual(100);
        expect(outcome.win).toBe(outcome.multiplier > 0);
        expect(Array.isArray(outcome.detail.reels)).toBe(true);
        expect(outcome.detail.reels).toHaveLength(3);
        expect(new Set(outcome.detail.reels as string[]).size).toBeGreaterThan(0);
      }
    }
  });

  it("rejects an unknown table", () => {
    const provider = new MockTableProvider();
    expect(() => provider.spin("missing", 1000)).toThrow(/Unknown table/);
  });
});