import { describe, expect, it } from "vitest";
import { addAccount, assertConserved, createLedgerState, postJournal, LedgerError, type LedgerState } from "../src/journal";
import { formatMicros, toMicros } from "../src/money";

function setup(): LedgerState {
  const state = createLedgerState();
  addAccount(state, { id: "user-cash", code: "USER_DEMO:1", currency: "USD", normalSide: "DEBIT", kind: "USER", userId: "1" });
  addAccount(state, { id: "system-clearing", code: "SYSTEM_CLEARING_USD", currency: "USD", normalSide: "CREDIT", kind: "SYSTEM" });
  addAccount(state, { id: "system-revenue", code: "SYSTEM_REVENUE_USD", currency: "USD", normalSide: "CREDIT", kind: "SYSTEM" });
  return state;
}

describe("money", () => {
  it("parses and formats micro-units exactly", () => {
    expect(toMicros("10.00")).toBe(10_000_000n);
    expect(toMicros("-0.01")).toBe(-10_000n);
    expect(toMicros(0.5, 2)).toBe(500_000n);
    expect(formatMicros(10_000_000n)).toBe("10.00");
    expect(formatMicros(-10_000n)).toBe("-0.01");
  });

  it("rejects floats and exponent notation", () => {
    expect(() => toMicros(0.1 + 0.2)).toThrow();
    expect(() => toMicros("1e3")).toThrow();
  });
});

describe("double-entry ledger", () => {
  it("posts a balanced journal and balances the accounts", () => {
    const state = setup();
    postJournal(state, {
      idempotencyKey: "signup-journal-1",
      type: "BONUS",
      memo: "demo signup",
      postings: [
        { accountId: "user-cash", amountMicros: 10_000_000n },
        { accountId: "system-clearing", amountMicros: -10_000_000n },
      ],
    });
    expect(state.journals).toHaveLength(1);
    expect(state.journals[0].postings.reduce((sum, p) => sum + p.amountMicros, 0n)).toBe(0n);
    expect(state.accounts.get("user-cash")?.code).toBe("USER_DEMO:1");
  });

  it("rejects unbalanced journals per currency", () => {
    const state = setup();
    expect(() =>
      postJournal(state, {
        idempotencyKey: "bad-journal-1",
        type: "BAD",
        memo: "unbalanced",
        postings: [
          { accountId: "user-cash", amountMicros: 100n },
          { accountId: "system-clearing", amountMicros: -99n },
        ],
      }),
    ).toThrowError(LedgerError);
  });

  it("rejects cross-currency journals", () => {
    const state = setup();
    addAccount(state, { id: "user-usdt", code: "USER_USDT:1", currency: "USDT", normalSide: "DEBIT", kind: "USER", userId: "1" });
    expect(() =>
      postJournal(state, {
        idempotencyKey: "cross-currency-1",
        type: "BAD",
        memo: "cross currency",
        postings: [
          { accountId: "user-cash", amountMicros: 100n },
          { accountId: "user-usdt", amountMicros: -100n },
        ],
      }),
    ).toThrowError(/does not balance/);
  });

  it("is idempotent by idempotency key", () => {
    const state = setup();
    const input = {
      idempotencyKey: "same-journal-1",
      type: "BONUS",
      memo: "once",
      postings: [
        { accountId: "user-cash", amountMicros: 5_000_000n },
        { accountId: "system-clearing", amountMicros: -5_000_000n },
      ],
    };
    const first = postJournal(state, input);
    const second = postJournal(state, input);
    expect(second.id).toBe(first.id);
    expect(state.journals).toHaveLength(1);
  });

  it("conserves money and reports balances", () => {
    const state = setup();
    postJournal(state, {
      idempotencyKey: "deposit-journal-1",
      type: "DEPOSIT",
      memo: "deposit",
      postings: [
        { accountId: "user-cash", amountMicros: 2_500_000n },
        { accountId: "system-clearing", amountMicros: -2_500_000n },
      ],
    });
    assertConserved(state);
    expect(state.accounts.size).toBeGreaterThan(0);
    const balances = state.journals.flatMap((j) => j.postings);
    expect(balances.reduce((sum, p) => sum + p.amountMicros, 0n)).toBe(0n);
  });

  it("rejects zero and duplicate postings", () => {
    const state = setup();
    expect(() =>
      postJournal(state, {
        idempotencyKey: "zero-posting-1",
        type: "BAD",
        memo: "zero",
        postings: [
          { accountId: "user-cash", amountMicros: 0n },
          { accountId: "system-clearing", amountMicros: 0n },
        ],
      }),
    ).toThrowError(LedgerError);
    expect(() =>
      postJournal(state, {
        idempotencyKey: "duplicate-posting-1",
        type: "BAD",
        memo: "dup",
        postings: [
          { accountId: "user-cash", amountMicros: 1n },
          { accountId: "user-cash", amountMicros: -1n },
        ],
      }),
    ).toThrowError(/Duplicate/);
  });
});