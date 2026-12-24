"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatMoney } from "@/lib/format";
import type { CasinoTable, FeedItem, TableRound } from "@/lib/types";

interface TableResult {
  round: TableRound;
  at: string;
}

const GAME_LABELS: Record<string, string> = {
  DICE: "Dice",
  LIMBO: "Limbo",
  MINES: "Mines",
  PLINKO: "Plinko",
  CRASH: "Crash",
  TABLE: "Table",
};

function gameLabel(item: FeedItem): string {
  if (item.kind === "table" && item.tableTitle) return item.tableTitle;
  return GAME_LABELS[item.game] ?? item.game;
}

export function CasinoLive() {
  const { user, refresh, loading: authLoading } = useAuth();
  const [tables, setTables] = useState<CasinoTable[]>([]);
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [bets, setBets] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, TableResult>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const loadTables = useCallback(async () => {
    try {
      setTables(await apiFetch<CasinoTable[]>("/casino/tables"));
    } catch {
      // The table list is optional; a sign-in wall is handled by the auth check.
    }
  }, []);

  const loadFeed = useCallback(async () => {
    try {
      setFeed(await apiFetch<FeedItem[]>("/casino/feed?limit=20"));
      setUpdatedAt(new Date().toISOString());
    } catch {
      // Keep the last feed visible on a transient failure.
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    void loadTables();
    void loadFeed();
    const timer = setInterval(() => void loadFeed(), 5000);
    return () => clearInterval(timer);
  }, [authLoading, loadTables, loadFeed]);

  async function spin(table: CasinoTable) {
    const bet = Number(bets[table.id] ?? 10);
    if (!Number.isFinite(bet) || bet <= 0) {
      setError("Enter a valid bet.");
      return;
    }
    setBusy(table.id);
    setError("");
    try {
      const round = await apiFetch<TableRound>(`/casino/tables/${table.id}/bets`, {
        method: "POST",
        body: JSON.stringify({ bet, idempotencyKey: crypto.randomUUID() }),
      });
      setResults((current) => ({ ...current, [table.id]: { round, at: new Date().toISOString() } }));
      await Promise.all([loadFeed(), refresh()]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not place the bet.");
    } finally {
      setBusy(null);
    }
  }

  if (authLoading) {
    return (
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="h-64 animate-pulse rounded-2xl border border-line bg-panel" aria-hidden />
        <div className="h-64 animate-pulse rounded-2xl border border-line bg-panel" aria-hidden />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="rounded-2xl border border-line bg-panel p-8 text-center">
        <h2 className="text-lg font-semibold text-ink">Sign in to play the tables</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
          Table spins use the same demo wallet as the rest of the casino. Simulation mode only: real money is disabled.
        </p>
        <a
          href="/en/login"
          className="mt-5 inline-flex rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
        >
          Sign in
        </a>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <div>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-ink">Tables</h2>
          <span className="text-xs text-muted">
            {tables.filter((table) => table.isActive).length} active · mock provider
          </span>
        </div>

        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          {tables.map((table) => {
            const result = results[table.id];
            const reels = (result?.round.result.reels ?? []) as string[];
            return (
              <article key={table.id} className="rounded-2xl border border-line bg-panel p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold text-ink">{table.title}</h3>
                    <p className="mt-1 text-xs uppercase tracking-wide text-muted">
                      {table.kind === "LIVE" ? "Live table" : "Slots"} · {Math.round(table.rtp * 100)}% RTP
                    </p>
                  </div>
                  <span className="rounded-full border border-line bg-panel2 px-2 py-1 font-mono text-[10px] uppercase tracking-wide text-muted">
                    {table.kind}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <input
                    aria-label={`Bet on ${table.title}`}
                    type="number"
                    min={table.minBetCents / 100}
                    max={table.maxBetCents / 100}
                    step={1}
                    value={bets[table.id] ?? "10"}
                    onChange={(event) => setBets((current) => ({ ...current, [table.id]: event.target.value }))}
                    className="w-24 rounded-xl border border-line bg-panel2 px-3 py-2 text-sm text-ink"
                  />
                  <button
                    type="button"
                    onClick={() => void spin(table)}
                    disabled={busy === table.id}
                    className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white transition-opacity disabled:opacity-50"
                  >
                    {busy === table.id ? "Spinning…" : "Spin"}
                  </button>
                </div>

                {result && (
                  <div className="mt-4 rounded-xl border border-line bg-panel2 p-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex gap-1">
                        {reels.map((symbol, index) => (
                          <span
                            key={`${result.round.id}-${index}`}
                            className="grid h-9 min-w-9 place-items-center rounded-lg border border-line bg-panel px-2 font-mono text-[11px] font-semibold text-ink"
                          >
                            {symbol}
                          </span>
                        ))}
                      </div>
                      <span className={`font-mono text-sm ${result.round.won ? "text-emerald-300" : "text-muted"}`}>
                        {result.round.won ? `${result.round.multiplier}x` : "loss"}
                      </span>
                    </div>
                    <p className={`mt-2 text-sm ${result.round.won ? "text-emerald-300" : "text-muted"}`}>
                      {result.round.won ? "Won" : "Lost"} {formatMoney(result.round.bet)} →{" "}
                      {formatMoney(result.round.payout)}
                    </p>
                  </div>
                )}
              </article>
            );
          })}
        </div>

        {error && (
          <p className="mt-4 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-200" role="alert">
            {error}
          </p>
        )}
      </div>

      <aside>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-ink">Live feed</h2>
          <span className="flex items-center gap-1.5 text-xs text-muted">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400/70" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            live
          </span>
        </div>

        <div className="mt-3 overflow-hidden rounded-2xl border border-line bg-panel">
          {feed.length === 0 ? (
            <p className="p-4 text-sm text-muted">No rounds yet.</p>
          ) : (
            <ul>
              {feed.map((item) => (
                <li key={item.id} className="flex items-start gap-3 border-b border-line/70 px-4 py-3 last:border-0">
                  <span className="mt-0.5 grid h-7 w-14 shrink-0 place-items-center rounded-full bg-white/5 font-mono text-[10px] text-muted">
                    {item.player}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-ink">{gameLabel(item)}</p>
                    <p className="text-xs text-muted">
                      {formatMoney(item.bet)} bet
                      {item.tableTitle ? ` · ${item.tableTitle}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`font-mono text-sm ${item.won ? "text-emerald-300" : "text-muted"}`}>
                      {item.won ? `+${formatMoney(item.payout - item.bet)}` : `-${formatMoney(item.bet)}`}
                    </p>
                    <p className="text-[11px] text-muted">{item.multiplier > 0 ? `${item.multiplier}x` : "loss"}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {updatedAt && (
          <p className="mt-2 text-right text-[11px] text-muted">
            Updated {new Date(updatedAt).toLocaleTimeString()}
          </p>
        )}
      </aside>
    </div>
  );
}