/**
 * Boundary for non-crash casino tables (slots, live-style tables).
 *
 * Crash is handled by `CasinoService` with its own provably-fair engine. Tables
 * are a separate provider because the math and the result shape differ; a
 * real supplier (or a slots provider) can be plugged in behind this interface
 * without touching the wallet, ledger or progress paths.
 */

export type TableKind = "SLOTS" | "LIVE";

export interface CasinoTable {
  id: string;
  slug: string;
  title: string;
  kind: TableKind;
  minBetCents: number;
  maxBetCents: number;
  /** Theoretical RTP for the table under the current provider mode. */
  rtp: number;
  isActive: boolean;
}

export interface TableOutcome {
  win: boolean;
  /** Multiplier applied to the stake; 0 on a loss. */
  multiplier: number;
  detail: Record<string, unknown>;
}

export interface CasinoTableProvider {
  listTables(): CasinoTable[];
  /**
   * Produce the outcome for one spin. The caller persists the round and moves
   * the wallet; the provider must not touch balances or ledger rows.
   */
  spin(tableId: string, betCents: number): TableOutcome;
}