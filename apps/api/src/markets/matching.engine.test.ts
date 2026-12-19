import { describe, expect, it } from "vitest";
import {
  bookFromOrders,
  matchIncoming,
  type RestingOrder,
} from "./matching.engine";

function order(overrides: Partial<RestingOrder> & { id: string; price: number | null; side: "BUY" | "SELL" }): RestingOrder {
  const amountCents = overrides.amountCents ?? 1000;
  return {
    outcomeId: "yes",
    type: overrides.type ?? "LIMIT",
    amountCents,
    remainingCents: amountCents,
    remainingShares: overrides.remainingShares ?? Math.round((amountCents / (overrides.price ?? 1)) * 1e6) / 1e6,
    seq: overrides.seq ?? 1,
    ...overrides,
  };
}

describe("matching engine", () => {
  it("sweeps asks in price-time order at the maker's price", () => {
    const book = bookFromOrders([
      order({ id: "m1", side: "SELL", price: 40, amountCents: 1000, seq: 1 }),
      order({ id: "m2", side: "SELL", price: 45, amountCents: 1500, seq: 2 }),
    ]);
    const result = matchIncoming(book, order({ id: "t1", side: "BUY", price: 50, amountCents: 2000, seq: 3 }));

    expect(result.fills).toHaveLength(2);
    expect(result.fills[0]).toMatchObject({ makerOrderId: "m1", price: 40, amountCents: 1000, shares: 25 });
    expect(result.fills[1]).toMatchObject({ makerOrderId: "m2", price: 45, amountCents: 1000, shares: 22.222222 });
    expect(result.remainingCents).toBe(0);
    expect(result.rest).toBeNull();
    expect(book.asks).toHaveLength(1);
    expect(book.asks[0].id).toBe("m2");
    expect(book.asks[0].remainingCents).toBe(500);
  });

  it("rests the unsold remainder of a limit buy as a bid", () => {
    const book = bookFromOrders([]);
    const result = matchIncoming(book, order({ id: "t1", side: "BUY", price: 45, amountCents: 3000, seq: 1 }));

    expect(result.fills).toHaveLength(0);
    expect(result.rest).not.toBeNull();
    expect(result.rest).toMatchObject({ id: "t1", side: "BUY", price: 45, remainingCents: 3000, remainingShares: 66.666667 });
    expect(book.bids).toHaveLength(1);
  });

  it("sweeps bids for a limit sell at the maker's price", () => {
    const book = bookFromOrders([
      order({ id: "m1", side: "BUY", price: 50, amountCents: 1000, seq: 1 }),
      order({ id: "m2", side: "BUY", price: 40, amountCents: 2000, seq: 2 }),
    ]);
    const result = matchIncoming(book, order({ id: "t1", side: "SELL", price: 40, amountCents: 2500, seq: 3 }));

    expect(result.fills).toHaveLength(2);
    expect(result.fills[0]).toMatchObject({ makerOrderId: "m1", price: 50, amountCents: 1000, shares: 20 });
    expect(result.fills[1]).toMatchObject({ makerOrderId: "m2", price: 40, amountCents: 1500, shares: 37.5 });
    expect(result.remainingCents).toBe(0);
    expect(book.bids).toHaveLength(1);
  });

  it("market orders sweep liquidity and do not rest", () => {
    const book = bookFromOrders([
      order({ id: "m1", side: "SELL", price: 40, amountCents: 1000, seq: 1 }),
      order({ id: "m2", side: "SELL", price: 50, amountCents: 1000, seq: 2 }),
    ]);
    const result = matchIncoming(book, order({ id: "t1", side: "BUY", type: "MARKET", price: null, amountCents: 2500, seq: 3 }));

    expect(result.fills).toHaveLength(2);
    expect(result.fills[0]).toMatchObject({ price: 40, amountCents: 1000 });
    expect(result.fills[1]).toMatchObject({ price: 50, amountCents: 1000 });
    expect(result.remainingCents).toBe(500);
    expect(result.rest).toBeNull();
    expect(book.asks).toHaveLength(0);
  });

  it("does not trade when there is no liquidity", () => {
    const book = bookFromOrders([]);
    const result = matchIncoming(book, order({ id: "t1", side: "BUY", price: 40, amountCents: 1000, seq: 1 }));
    expect(result.fills).toHaveLength(0);
    expect(result.rest?.remainingCents).toBe(1000);
  });

  it("uses time priority when prices are equal", () => {
    const book = bookFromOrders([
      order({ id: "m1", side: "BUY", price: 50, amountCents: 500, seq: 1 }),
      order({ id: "m2", side: "BUY", price: 50, amountCents: 500, seq: 2 }),
    ]);
    const result = matchIncoming(book, order({ id: "t1", side: "SELL", price: 50, amountCents: 900, seq: 3 }));

    expect(result.fills.map((fill) => fill.makerOrderId)).toEqual(["m1", "m2"]);
    expect(result.fills[0].amountCents).toBe(500);
    expect(result.fills[1].amountCents).toBe(400);
    expect(result.remainingCents).toBe(0);
  });

  it("does not match against the opposite side", () => {
    const book = bookFromOrders([order({ id: "m1", side: "SELL", price: 30, amountCents: 1000, seq: 1 })]);
    const result = matchIncoming(book, order({ id: "t1", side: "SELL", price: 20, amountCents: 1000, seq: 2 }));
    expect(result.fills).toHaveLength(0);
    expect(result.rest?.remainingCents).toBe(1000);
  });
});