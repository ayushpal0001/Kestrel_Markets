export type LedgerSide = "DEBIT" | "CREDIT";

export interface LedgerAccount {
  id: string;
  code: string;
  currency: string;
  normalSide: LedgerSide;
  kind: "USER" | "SYSTEM" | "INTERNAL";
  userId?: string;
}

export interface PostingInput {
  accountId: string;
  amountMicros: bigint;
}

export interface PostedPosting extends PostingInput {
  id: string;
}

export interface PostedJournal {
  id: string;
  idempotencyKey: string;
  type: string;
  memo: string;
  refType?: string;
  refId?: string;
  createdAt: number;
  postings: PostedPosting[];
}

export interface JournalInput {
  idempotencyKey: string;
  type: string;
  memo: string;
  postings: PostingInput[];
  refType?: string;
  refId?: string;
  createdAt?: number;
}

export class LedgerError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "LedgerError";
    this.code = code;
  }
}

export interface LedgerState {
  accounts: Map<string, LedgerAccount>;
  journals: PostedJournal[];
  byKey: Map<string, PostedJournal>;
}

export function createLedgerState(): LedgerState {
  return { accounts: new Map(), journals: [], byKey: new Map() };
}

export function addAccount(state: LedgerState, account: LedgerAccount): LedgerAccount {
  if (!account.id || !account.code) throw new LedgerError("ACCOUNT_INVALID", "Account id/code are required");
  if (state.accounts.has(account.id)) throw new LedgerError("ACCOUNT_EXISTS", `Account ${account.id} exists`);
  if (state.accounts.has(account.code)) throw new LedgerError("ACCOUNT_CODE_EXISTS", `Account code ${account.code} exists`);
  if (!account.currency) throw new LedgerError("CURRENCY_INVALID", "Account currency is required");
  if (account.normalSide !== "DEBIT" && account.normalSide !== "CREDIT") {
    throw new LedgerError("SIDE_INVALID", "normalSide must be DEBIT or CREDIT");
  }
  state.accounts.set(account.id, account);
  return account;
}

export function getAccount(state: LedgerState, accountId: string): LedgerAccount {
  const account = state.accounts.get(accountId);
  if (!account) throw new LedgerError("ACCOUNT_NOT_FOUND", `Account ${accountId} not found`);
  return account;
}

/**
 * Validate a journal before it is posted:
 * - non-empty idempotency key
 * - at least two postings, unique accounts, non-zero BigInt amounts
 * - every posting references an existing account
 * - all postings in each currency sum to zero (double-entry)
 */
export function validateJournal(state: LedgerState, input: JournalInput): void {
  if (!input.idempotencyKey || input.idempotencyKey.length < 8) {
    throw new LedgerError("IDEMPOTENCY_INVALID", "Idempotency key is required (min 8 chars)");
  }
  if (!input.postings || input.postings.length < 2) {
    throw new LedgerError("POSTINGS_INVALID", "A journal needs at least two postings");
  }
  const seen = new Set<string>();
  const totals = new Map<string, bigint>();
  for (const posting of input.postings) {
    if (!posting.accountId) throw new LedgerError("POSTING_ACCOUNT_INVALID", "Posting account is required");
    if (seen.has(posting.accountId)) {
      throw new LedgerError("DUPLICATE_POSTING", `Duplicate posting for account ${posting.accountId}`);
    }
    seen.add(posting.accountId);
    if (typeof posting.amountMicros !== "bigint") {
      throw new LedgerError("AMOUNT_INVALID", "Posting amounts must be BigInt micro-units");
    }
    if (posting.amountMicros === 0n) {
      throw new LedgerError("ZERO_POSTING", "Zero postings are not allowed");
    }
    getAccount(state, posting.accountId);
    totals.set(posting.accountId, (totals.get(posting.accountId) ?? 0n) + posting.amountMicros);
  }
  // Group by currency using the account map.
  const byCurrency = new Map<string, bigint>();
  for (const posting of input.postings) {
    const currency = getAccount(state, posting.accountId).currency;
    byCurrency.set(currency, (byCurrency.get(currency) ?? 0n) + posting.amountMicros);
  }
  for (const [currency, total] of byCurrency) {
    if (total !== 0n) throw new LedgerError("UNBALANCED_JOURNAL", `Journal does not balance for ${currency} (total ${total})`);
  }
}

export function postJournal(state: LedgerState, input: JournalInput): PostedJournal {
  const existing = state.byKey.get(input.idempotencyKey);
  if (existing) return existing;

  validateJournal(state, input);

  const posted: PostedJournal = {
    id: `j_${state.journals.length.toString(36)}_${Math.random().toString(36).slice(2, 10)}`,
    idempotencyKey: input.idempotencyKey,
    type: input.type,
    memo: input.memo,
    refType: input.refType,
    refId: input.refId,
    createdAt: input.createdAt ?? Date.now(),
    postings: input.postings.map((posting, index) => ({
      id: `p_${state.journals.length.toString(36)}_${index.toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      accountId: posting.accountId,
      amountMicros: posting.amountMicros,
    })),
  };
  state.journals.push(posted);
  state.byKey.set(posted.idempotencyKey, posted);
  return posted;
}

export function allBalances(state: LedgerState): Map<string, bigint> {
  const balances = new Map<string, bigint>();
  for (const account of state.accounts.values()) balances.set(account.id, 0n);
  for (const journal of state.journals) {
    for (const posting of journal.postings) {
      balances.set(posting.accountId, (balances.get(posting.accountId) ?? 0n) + posting.amountMicros);
    }
  }
  return balances;
}

export function accountBalance(state: LedgerState, accountId: string): bigint {
  getAccount(state, accountId);
  return allBalances(state).get(accountId) ?? 0n;
}

/** Every currency must net to zero across all postings (no money created or destroyed). */
export function assertConserved(state: LedgerState): void {
  const currencyOf = new Map([...state.accounts.entries()].map(([id, account]) => [id, account.currency]));
  const totals = new Map<string, bigint>();
  for (const journal of state.journals) {
    for (const posting of journal.postings) {
      const currency = currencyOf.get(posting.accountId);
      if (!currency) throw new LedgerError("ACCOUNT_NOT_FOUND", "Posting references a missing account");
      totals.set(currency, (totals.get(currency) ?? 0n) + posting.amountMicros);
    }
  }
  for (const [currency, total] of totals) {
    if (total !== 0n) throw new LedgerError("CONSERVATION_VIOLATION", `Currency ${currency} total is ${total}`);
  }
}