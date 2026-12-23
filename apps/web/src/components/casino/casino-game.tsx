"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatMoney, formatDateTime } from "@/lib/format";
import {
  payoutFor,
  quoteMultiplier,
  verifyRound,
  winChance,
  type GameParams,
} from "@/lib/fair";
import type { CasinoGameId, CasinoRound, ProvablyFair, ProvablyFairRound } from "@/lib/types";

const META: Record<CasinoGameId, { label: string; rtp: number; edge: string; blurb: string }> = {
  DICE: { label: "Dice", rtp: 0.99, edge: "1%", blurb: "Pick under or over a target. The payout is 99 divided by your win chance." },
  LIMBO: { label: "Limbo", rtp: 0.99, edge: "1%", blurb: "Pick a multiplier. You win if the roll reaches it." },
  MINES: { label: "Mines", rtp: 0.98, edge: "2%", blurb: "Clear cells on a 5x5 grid while avoiding 3-15 mines." },
  PLINKO: { label: "Plinko", rtp: 0.9734, edge: "2.66%", blurb: "Drop a ball down an 8-row board and collect the bucket multiplier." },
  CRASH: { label: "Crash", rtp: 0.99, edge: "1%", blurb: "Set an auto cash-out or cash out manually. The round busts before either if the crash point is lower." },
};

const DEFAULT_PARAMS: Record<CasinoGameId, GameParams> = {
  DICE: { mode: "UNDER", target: 50 },
  LIMBO: { target: 2 },
  MINES: { mines: 5, picks: 3 },
  PLINKO: { rows: 8 },
  CRASH: { autoCashout: 2 },
};

// Demo hard mode: every setting keeps the win chance at or below ~30%.
const HARD_PARAMS: Record<CasinoGameId, GameParams> = {
  DICE: { mode: "UNDER", target: 30 },
  LIMBO: { target: 3.3 },
  MINES: { mines: 8, picks: 3 },
  PLINKO: { rows: 8, risk: "high" },
  CRASH: { autoCashout: 3.3 },
};

const CASINO_GAMES: CasinoGameId[] = ["DICE", "LIMBO", "MINES", "PLINKO", "CRASH"];

function isGameId(value: string): value is CasinoGameId {
  return CASINO_GAMES.includes(value as CasinoGameId);
}

function paramsFromRound(round: CasinoRound): GameParams {
  const r = round.result;
  switch (round.game) {
    case "DICE":
      return { mode: (r.mode as "UNDER" | "OVER") ?? "UNDER", target: Number(r.target ?? 50) };
    case "LIMBO":
      return { target: Number(r.target ?? 2) };
    case "MINES":
      return { mines: Number(r.mines ?? 5), picks: Number(r.picks ?? 3) };
    case "PLINKO":
          return { rows: 8, risk: (r.risk as "low" | "high") ?? "low" };
    case "CRASH":
      return { autoCashout: Number(r.autoCashout ?? 2) };
  }
}

function money(value: number): string {
  return formatMoney(value);
}

export function CasinoGame({ game }: { game: CasinoGameId }) {
  const { user, refresh, loading: authLoading } = useAuth();
  const meta = META[game];

  const [balance, setBalance] = useState(0);
  const [bet, setBet] = useState(10);
  const [params, setParams] = useState<GameParams>(DEFAULT_PARAMS[game]);
  const [round, setRound] = useState<CasinoRound | null>(null);
  const [history, setHistory] = useState<CasinoRound[]>([]);
  const [fair, setFair] = useState<ProvablyFair | null>(null);
  const [clientSeed, setClientSeed] = useState("");
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [verification, setVerification] = useState<{ valid: boolean; seedHashMatches: boolean; note: string } | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [loading, setLoading] = useState(true);
  const [hardMode, setHardMode] = useState(true);

  useEffect(() => {
    let cancelled = false;
    apiFetch<{ harshMode: boolean; lossRate: number }>("/casino/config")
      .then((data) => {
        if (cancelled) return;
        setHardMode(data.harshMode);
        setParams(data.harshMode ? HARD_PARAMS[game] : DEFAULT_PARAMS[game]);
      })
      .catch(() => {
        // Keep the hard defaults if the config is unavailable.
      });
    return () => {
      cancelled = true;
    };
  }, [game]);

  const wallet = useMemo(
    () => user?.wallets.find((w) => w.accountType === "DEMO"),
    [user],
  );

  useEffect(() => {
    if (wallet) setBalance(Number(wallet.balance));
  }, [wallet]);

  const loadHistory = useCallback(async () => {
    try {
      const rows = await apiFetch<CasinoRound[]>("/casino/history?limit=20");
      setHistory(rows);
      setSelectedId((current) => current ?? rows[0]?.id ?? null);
    } catch {
      // History is optional; the next bet still works.
    }
  }, []);

  const loadFair = useCallback(async () => {
    try {
      const data = await apiFetch<ProvablyFair>("/casino/provably-fair");
      setFair(data);
      setClientSeed(data.clientSeed);
    } catch {
      // Ignore; the panel shows an empty state.
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    setLoading(false);
    void loadHistory();
    void loadFair();
  }, [authLoading, loadHistory, loadFair]);

  const selectedRound = useMemo(
    () => history.find((row) => row.id === selectedId) ?? round,
    [history, round, selectedId],
  );

  const amount = Number.isFinite(bet) ? Math.round(bet * 100) / 100 : 0;

  const [autoEnabled, setAutoEnabled] = useState(false);
  const [autoTarget, setAutoTarget] = useState(10);
  const [autoRunning, setAutoRunning] = useState(false);
  const [autoPlaced, setAutoPlaced] = useState(0);
  const autoStopRef = useRef(false);

  const quote = useMemo(() => {
    const multiplier = quoteMultiplier(game, params);
    const amount = Number.isFinite(bet) && bet > 0 ? bet : 0;
    return {
      multiplier,
      payout: multiplier > 0 ? Math.floor(amount * multiplier) : 0,
      chance: winChance(game, params),
    };
  }, [game, params, bet]);

  const placeRoundOnce = async (): Promise<CasinoRound> => {
    const payload: Record<string, unknown> = {
      game,
      bet: amount,
      params,
      idempotencyKey: crypto.randomUUID(),
    };
    // An empty client seed is omitted: the API treats it as "use the current one".
    if (clientSeed) payload.clientSeed = clientSeed;

    const created = await apiFetch<CasinoRound>("/casino/rounds", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    setRound(created);
    setSelectedId(created.id);
    setVerification(null);
    setNotice(created.won ? `Won ${money(created.payout)}` : `Lost ${money(created.bet)}`);
    await refresh();
    await Promise.all([loadHistory(), loadFair()]);
    return created;
  };

  const play = async () => {
    setError("");
    setNotice("");
    if (!Number.isFinite(amount) || amount < 0.1) {
      setError("Minimum bet is USD 0.10.");
      return;
    }
    if (amount > balance) {
      setError("Insufficient demo balance.");
      return;
    }
    setPlacing(true);
    try {
      await placeRoundOnce();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not place the bet.");
    } finally {
      setPlacing(false);
    }
  };

  const startAuto = async () => {
    if (autoRunning) return;
    if (!Number.isFinite(amount) || amount < 0.1) {
      setError("Minimum bet is USD 0.10.");
      return;
    }
    setError("");
    setNotice("");
    autoStopRef.current = false;
    setAutoRunning(true);
    setAutoPlaced(0);
    let placed = 0;
    try {
      while (placed < autoTarget && !autoStopRef.current) {
        await placeRoundOnce();
        placed += 1;
        setAutoPlaced(placed);
        if (placed < autoTarget) await new Promise((resolve) => setTimeout(resolve, 200));
      }
    } catch (caught) {
      if (!autoStopRef.current) {
        setError(caught instanceof Error ? caught.message : "Auto-bet stopped.");
      }
    } finally {
      if (!autoStopRef.current) setAutoRunning(false);
    }
  };

  const stopAuto = () => {
    autoStopRef.current = true;
    setAutoRunning(false);
  };

  const verifySelected = async () => {
    if (!selectedRound) return;
    setVerifying(true);
    setVerification(null);
    try {
      const result = await verifyRound({
        game: selectedRound.game,
        params: paramsFromRound(selectedRound),
        serverSeed: selectedRound.serverSeed,
        serverSeedHash: selectedRound.serverSeedHash,
        clientSeed: selectedRound.clientSeed,
        nonce: selectedRound.nonce,
        won: selectedRound.won,
        multiplier: selectedRound.multiplier,
        payout: selectedRound.payout,
        bet: selectedRound.bet,
      });
      setVerification({
        valid: result.valid,
        seedHashMatches: result.seedHashMatches,
        note: result.seedHashMatches
          ? "Server-seed commitment matches the revealed seed."
          : "Server-seed hash does not match the committed hash.",
      });
    } catch {
      setVerification({ valid: false, seedHashMatches: false, note: "Verification failed." });
    } finally {
      setVerifying(false);
    }
  };

  const setGameParam = (next: GameParams) => {
    setParams(next);
    setVerification(null);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 lg:px-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted">Casino / {meta.label}</p>
          <h1 className="mt-1 text-2xl font-semibold text-ink">{meta.label}</h1>
          <p className="mt-1 max-w-xl text-sm text-muted">{meta.blurb}</p>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <div className="text-right">
            <div className="text-[11px] uppercase tracking-wide text-muted">Demo balance</div>
            <div className="font-mono text-ink">{money(balance)}</div>
          </div>
          <span className="rounded-full border border-line bg-panel2 px-3 py-1 text-xs text-muted">
            RTP {(meta.rtp * 100).toFixed(2)}% · edge {meta.edge}
          </span>
        </div>
      </header>

            {hardMode && (
              <div className="mb-4 rounded-2xl border border-gold/30 bg-gold/10 px-4 py-3 text-sm text-ink">
                <span className="font-semibold">Demo hard mode on.</span> Settings are limited so a typical round loses
                ~70% (Dice win chance ≤30%, Limbo/Crash ≥3.30x, Mines 8/3 or higher risk, Plinko high risk). Seeds
                stay verifiable.
              </div>
            )}

            {authLoading ? (
        <div className="h-64 animate-pulse rounded-2xl border border-line bg-panel" />
      ) : !user ? (
        <div className="rounded-2xl border border-line bg-panel p-8 text-center text-sm text-muted">
          Sign in to play with the demo wallet.
        </div>
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
            <section className="flex flex-col rounded-2xl border border-line bg-panel p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-ink">Round</h2>
                {round && (
                  <span className={round.won ? "text-xs font-medium text-up" : "text-xs font-medium text-down"}>
                    {round.won ? "Won" : "Lost"} · {money(round.payout)}
                  </span>
                )}
              </div>
              <div className="flex flex-1 items-center justify-center py-6">
                {round ? <ResultView game={game} round={round} /> : <IdleView game={game} />}
              </div>
            </section>

            <aside className="space-y-4">
              <div className="rounded-2xl border border-line bg-panel p-5">
                <h2 className="text-sm font-semibold text-ink">Bet</h2>
                <div className="mt-3 flex items-end gap-2">
                  <div className="flex-1">
                    <label className="text-[11px] uppercase tracking-wide text-muted">Amount (USD)</label>
                    <input
                      type="number"
                      min={0.1}
                      step={0.1}
                      value={Number.isFinite(bet) ? bet : 0}
                      onChange={(event) => setBet(Number(event.target.value))}
                      className="mt-1 w-full rounded-xl border border-line bg-panel2 px-3 py-2 font-mono text-ink outline-none focus:border-primary-light/60"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setBet(Math.round(Math.max(0.1, balance / 2) * 100) / 100)}
                    className="mb-0.5 rounded-lg border border-line bg-panel2 px-2.5 py-2 text-xs text-muted hover:text-ink"
                  >
                    Half
                  </button>
                  <button
                    type="button"
                    onClick={() => setBet(Math.round(balance * 100) / 100)}
                    className="mb-0.5 rounded-lg border border-line bg-panel2 px-2.5 py-2 text-xs text-muted hover:text-ink"
                  >
                    Max
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[1, 5, 10, 50].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setBet(value)}
                      className="rounded-lg border border-line bg-panel2 px-2 py-1 text-xs text-muted hover:text-ink"
                    >
                      {value}
                    </button>
                  ))}
                </div>

                <div className="mt-4 space-y-1 border-t border-line pt-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted">Potential multiplier</span>
                    <span className="font-mono text-ink">
                      {quote.multiplier > 0 ? `${quote.multiplier.toFixed(2)}x` : "variable"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted">Potential return</span>
                    <span className="font-mono text-ink">{quote.multiplier > 0 ? money(quote.payout) : "—"}</span>
                  </div>
                  {quote.chance !== null && (
                    <div className="flex justify-between">
                      <span className="text-muted">Win chance</span>
                      <span className="font-mono text-ink">{quote.chance.toFixed(2)}%</span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={placing || autoRunning}
                  onClick={() => void play()}
                  className="mt-4 w-full rounded-xl bg-primary-light px-4 py-3 text-sm font-semibold text-white transition-opacity disabled:opacity-50"
                >
                  {autoRunning ? "Auto-betting…" : placing ? "Placing…" : `Place ${money(amount)} bet`}
                </button>
                <div className="mt-3 flex items-center gap-2 border-t border-line pt-3">
                  <label className="flex flex-1 items-center gap-2 text-xs text-muted">
                    <input
                      type="checkbox"
                      checked={autoEnabled}
                      onChange={(event) => setAutoEnabled(event.target.checked)}
                      disabled={autoRunning}
                      className="h-4 w-4 accent-[#7C5CFF]"
                    />
                    Auto bet
                  </label>
                  <select
                    value={autoTarget}
                    onChange={(event) => setAutoTarget(Number(event.target.value))}
                    disabled={autoRunning}
                    className="rounded-lg border border-line bg-panel2 px-2 py-1 text-xs text-ink"
                    aria-label="Auto-bet target"
                  >
                    {[5, 10, 25, 50, 100].map((value) => (
                      <option key={value} value={value}>{value}</option>
                    ))}
                  </select>
                  {autoRunning ? (
                    <button
                      type="button"
                      onClick={stopAuto}
                      className="rounded-lg bg-down/15 px-2.5 py-1 text-xs font-medium text-down"
                    >
                      Stop ({autoPlaced}/{autoTarget})
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void startAuto()}
                      disabled={!autoEnabled}
                      className="rounded-lg border border-line bg-panel2 px-2.5 py-1 text-xs text-muted disabled:opacity-40"
                    >
                      Start
                    </button>
                  )}
                </div>
                {error && <p className="mt-2 text-xs text-down">{error}</p>}
                {notice && <p className="mt-2 text-xs text-up">{notice}</p>}
                <p className="mt-3 text-[11px] leading-relaxed text-muted">
                  Simulation mode. The server computes the outcome from the committed seed; this client can recompute it.
                </p>
              </div>

              <Controls game={game} params={params} onChange={setGameParam} hardMode={hardMode} />
            </aside>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_22rem]">
            <FairPanel
              fair={fair}
              clientSeed={clientSeed}
              onClientSeedChange={setClientSeed}
              selectedRound={selectedRound}
              verifying={verifying}
              verification={verification}
              onVerify={() => void verifySelected()}
            />
            <HistoryTable
              rounds={history}
              selectedId={selectedRound?.id ?? null}
              onSelect={(id) => {
                setSelectedId(id);
                setVerification(null);
              }}
            />
          </div>
        </>
      )}
    </div>
  );
}

function Controls({
  game,
  params,
  onChange,
  hardMode,
}: {
  game: CasinoGameId;
  params: GameParams;
  onChange: (next: GameParams) => void;
  hardMode: boolean;
}) {
  if (game === "DICE") {
      const p = params as { mode: "UNDER" | "OVER"; target: number };
      const minTarget = hardMode && p.mode === "OVER" ? 70 : 2;
      const maxTarget = hardMode && p.mode === "UNDER" ? 30 : 98;
      const clampTarget = (value: number) => (hardMode ? Math.min(maxTarget, Math.max(minTarget, value)) : value);
      return (
        <div className="rounded-2xl border border-line bg-panel p-5">
          <h2 className="text-sm font-semibold text-ink">Settings</h2>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {(["UNDER", "OVER"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChange({ mode, target: clampTarget(p.target) } as GameParams)}
              className={`rounded-xl border px-3 py-2 text-sm font-medium ${
                p.mode === mode
                  ? "border-primary-light bg-primary-light/15 text-ink"
                  : "border-line bg-panel2 text-muted hover:text-ink"
              }`}
            >
              {mode === "UNDER" ? "Under" : "Over"}
            </button>
          ))}
        </div>
        <label className="mt-4 block text-[11px] uppercase tracking-wide text-muted">
          Target: {p.target}%
        </label>
        <input
                  type="range"
                  min={minTarget}
                  max={maxTarget}
                  value={p.target}
                  onChange={(event) => onChange({ mode: p.mode, target: clampTarget(Number(event.target.value)) } as GameParams)}
                  className="mt-2 w-full accent-[#7C5CFF]"
                />
                <div className="mt-1 flex justify-between text-[11px] text-muted">
                  <span>{minTarget}%</span>
                  <span>{maxTarget}%</span>
                </div>
      </div>
    );
  }

  if (game === "LIMBO") {
    const p = params as { target: number };
    return (
      <div className="rounded-2xl border border-line bg-panel p-5">
        <h2 className="text-sm font-semibold text-ink">Target multiplier</h2>
        <input
                  type="number"
                  min={hardMode ? 3.3 : 1.01}
                  max={1000}
                  step={0.01}
                  value={p.target}
                  onChange={(event) => onChange({ target: Number(event.target.value) } as GameParams)}
                  className="mt-3 w-full rounded-xl border border-line bg-panel2 px-3 py-2 font-mono text-ink outline-none focus:border-primary-light/60"
                />
                <p className="mt-2 text-[11px] leading-relaxed text-muted">
                  Win chance is 99 / target, so the house edge stays near 1%.
                  {hardMode ? " Hard mode minimum is 3.30x (about 30% win chance)." : ""}
                </p>
      </div>
    );
  }

  if (game === "MINES") {
      const p = params as { mines: number; picks: number };
      const maxPicks = 25 - p.mines;
      const safePicks = Math.min(p.picks, maxPicks);
      const minMines = hardMode ? 8 : 3;
      const minPicks = hardMode ? 3 : 1;
      return (
        <div className="rounded-2xl border border-line bg-panel p-5">
          <h2 className="text-sm font-semibold text-ink">Grid</h2>
          <label className="mt-3 block text-[11px] uppercase tracking-wide text-muted">
            Mines: {p.mines}
          </label>
          <input
            type="range"
            min={minMines}
            max={15}
            value={p.mines}
            onChange={(event) => {
              const mines = Number(event.target.value);
              const nextPicks = Math.min(Math.max(p.picks, minPicks), 25 - mines);
              onChange({ mines, picks: nextPicks } as GameParams);
            }}
            className="mt-2 w-full accent-[#7C5CFF]"
          />
          <label className="mt-4 block text-[11px] uppercase tracking-wide text-muted">
            Revealed: {safePicks}
          </label>
          <input
            type="range"
            min={minPicks}
            max={maxPicks}
            value={safePicks}
            onChange={(event) =>
              onChange({
                mines: p.mines,
                picks: Math.min(Math.max(Number(event.target.value), minPicks), maxPicks),
              } as GameParams)
            }
            className="mt-2 w-full accent-[#7C5CFF]"
          />
          <p className="mt-2 text-[11px] leading-relaxed text-muted">
            {safePicks} of {25 - p.mines} safe cells to clear. Win chance {(winChance("MINES", { mines: p.mines, picks: safePicks }) ?? 0).toFixed(2)}%.
            {hardMode ? " Hard mode needs 8+ mines and 3+ picks." : ""}
          </p>
        </div>
      );
    }

  if (game === "CRASH") {
    const p = params as { autoCashout: number };
    return (
      <div className="rounded-2xl border border-line bg-panel p-5">
        <h2 className="text-sm font-semibold text-ink">Auto cash-out</h2>
        <input
                  type="number"
                  min={hardMode ? 3.3 : 1.01}
                  max={1000}
                  step={0.01}
                  value={p.autoCashout}
                  onChange={(event) => onChange({ autoCashout: Number(event.target.value) } as GameParams)}
                  className="mt-3 w-full rounded-xl border border-line bg-panel2 px-3 py-2 font-mono text-ink outline-none focus:border-primary-light/60"
                />
                <p className="mt-2 text-[11px] leading-relaxed text-muted">
                                  The round runs live: watch the multiplier and it auto-cashes at your target, or busts first.
                                  {hardMode ? " Hard mode minimum is 3.30x (about 30% win chance)." : ""}
                                </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-line bg-panel p-5">
      <h2 className="text-sm font-semibold text-ink">Board</h2>
            <p className="mt-2 text-[11px] leading-relaxed text-muted">
              Fixed 8-row Plinko board with 9 buckets. The outcome comes from the round hash.
              {hardMode ? " High risk: only the center bucket pays (~72.7% loss rate)." : ""}
            </p>
    </div>
  );
}

function ResultView({ game, round }: { game: CasinoGameId; round: CasinoRound }) {
  const r = round.result;

  if (game === "DICE") {
    const roll = Number(r.roll ?? 0);
    const target = Number(r.target ?? 50);
    return (
      <div className="w-full max-w-md">
        <div className="flex items-end justify-between">
          <div>
            <div className="text-[11px] uppercase tracking-wide text-muted">Roll</div>
            <div className="font-mono text-3xl text-ink">{roll.toFixed(2)}</div>
          </div>
          <div className="text-right">
            <div className="text-[11px] uppercase tracking-wide text-muted">
              {r.mode === "UNDER" ? "Under" : "Over"} {target}
            </div>
            <div className="font-mono text-sm text-muted">
              {round.won ? "win" : "loss"} · {round.multiplier.toFixed(2)}x
            </div>
          </div>
        </div>
        <div className="relative mt-6 h-24 rounded-xl border border-line bg-panel2">
          <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 bg-gradient-to-r from-up/50 via-panel to-down/50" />
          <div
            className="absolute top-1/2 h-4 w-1 -translate-x-1/2 -translate-y-1/2 bg-ink"
            style={{ left: `${Math.min(100, Math.max(0, roll))}%` }}
            title={`Roll ${roll}`}
          />
          <div
            className="absolute top-0 h-full w-0.5 border-l-2 border-dashed border-gold"
            style={{ left: `${Math.min(100, Math.max(0, target))}%` }}
            title={`Target ${target}`}
          />
        </div>
        <div className="mt-2 flex justify-between text-[11px] text-muted">
          <span>0</span>
          <span>50</span>
          <span>100</span>
        </div>
      </div>
    );
  }

  if (game === "LIMBO") {
    return (
      <div className="text-center">
        <div className="text-[11px] uppercase tracking-wide text-muted">Target</div>
        <div className="font-mono text-3xl text-ink">{Number(r.target ?? 0).toFixed(2)}x</div>
        <div className={`mt-4 text-2xl font-semibold ${round.won ? "text-up" : "text-down"}`}>
                  {round.won ? `${round.multiplier.toFixed(2)}x paid` : "Bust"}
                </div>
        <div className="mt-1 font-mono text-sm text-muted">Roll {Number(r.roll ?? 0).toFixed(4)}</div>
      </div>
    );
  }

  if (game === "MINES") {
    const mines = new Set((r.minePositions as number[]) ?? []);
    const revealed = new Set((r.revealed as number[]) ?? []);
    return (
      <div className="w-full max-w-md">
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: 25 }, (_, index) => {
            const isMine = mines.has(index);
            const isRevealed = revealed.has(index);
            const state = isMine ? "mine" : isRevealed ? "safe" : "hidden";
            const classes =
              state === "mine"
                ? "border-down/40 bg-down/15 text-down"
                : state === "safe"
                  ? "border-up/30 bg-up/10 text-up"
                  : "border-line bg-panel2 text-muted";
            return (
              <div
                key={index}
                className={`flex aspect-square items-center justify-center rounded-xl border text-lg font-mono ${classes}`}
              >
                {state === "hidden" ? "" : state === "mine" ? "◆" : "✓"}
              </div>
            );
          })}
        </div>
        <div className="mt-4 text-center text-sm text-muted">
          {Number(r.mines ?? 0)} mines · {Number(r.picks ?? 0)} revealed ·{" "}
          <span className={round.won ? "text-up" : "text-down"}>
            {round.won ? `${round.multiplier.toFixed(2)}x paid` : "Hit a mine"}
          </span>
        </div>
      </div>
    );
  }

  if (game === "PLINKO") {
    const path = (r.path as string[]) ?? [];
    let column = 4;
    const columns = path.map((move) => {
      column += move === "R" ? 1 : -1;
      return column;
    });
    const finalBucket = Number(r.bucket ?? 4);
    return (
      <div className="w-full max-w-md">
        <div className="rounded-xl border border-line bg-panel2 p-3">
          {Array.from({ length: path.length }, (_, row) => (
            <div key={row} className="flex items-center gap-1">
              {Array.from({ length: 9 }, (_, bucket) => (
                <div
                  key={bucket}
                  className={`h-5 flex-1 rounded ${
                    row === path.length - 1 && bucket === finalBucket
                      ? "bg-gold/40"
                      : columns[row] === bucket
                        ? "bg-primary-light/40"
                        : "bg-line/40"
                  }`}
                />
              ))}
            </div>
          ))}
        </div>
        <div className="mt-3 text-center font-mono text-sm text-muted">
          Bucket {finalBucket} · {r.multiplier ? `${Number(r.multiplier).toFixed(2)}x` : "no payout"}
        </div>
      </div>
    );
  }

  // CRASH
  return (
    <div className="text-center">
      <div className="text-[11px] uppercase tracking-wide text-muted">Crash point</div>
      <div className="font-mono text-3xl text-ink">{Number(r.crashPoint ?? 0).toFixed(2)}x</div>
      <div className="mt-2 text-sm text-muted">
        Auto cash-out {Number(r.autoCashout ?? 0).toFixed(2)}x
      </div>
      <div className={`mt-4 text-2xl font-semibold ${round.won ? "text-up" : "text-down"}`}>
        {round.won ? `${round.multiplier.toFixed(2)}x paid` : "Busted"}
      </div>
    </div>
  );
}

function IdleView({ game }: { game: CasinoGameId }) {
  return (
    <div className="max-w-sm text-center">
      <div className="text-4xl">🎲</div>
      <p className="mt-3 text-sm text-muted">
        {game === "PLINKO"
          ? "Place a bet and drop the ball. The bucket multiplier is shown after the round."
          : "Place a bet to run a round. The result and the full seed are shown below."}
      </p>
    </div>
  );
}

export function FairPanel({
  fair,
  clientSeed,
  onClientSeedChange,
  selectedRound,
  verifying,
  verification,
  onVerify,
}: {
  fair: ProvablyFair | null;
  clientSeed: string;
  onClientSeedChange: (value: string) => void;
  selectedRound: CasinoRound | null;
  verifying: boolean;
  verification: { valid: boolean; seedHashMatches: boolean; note: string } | null;
  onVerify: () => void;
}) {
  return (
    <section className="rounded-2xl border border-line bg-panel p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-ink">Provably fair</h2>
        <button
          type="button"
          onClick={onVerify}
          disabled={!selectedRound || verifying}
          className="rounded-lg border border-line bg-panel2 px-3 py-1.5 text-xs text-muted hover:text-ink disabled:opacity-50"
        >
          {verifying ? "Verifying…" : "Verify round"}
        </button>
      </div>

      <dl className="mt-3 space-y-1.5 font-mono text-[11px] text-muted">
        <div className="flex justify-between gap-3">
          <dt>Algorithm</dt>
          <dd className="text-ink">{fair?.algorithm ?? "—"}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Server seed hash</dt>
          <dd className="truncate text-ink" title={fair?.serverSeedHash ?? ""}>
            {fair?.serverSeedHash?.slice(0, 24) ?? "—"}
            {fair && fair.serverSeedHash && fair.serverSeedHash.length > 24 ? "…" : ""}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Nonce</dt>
          <dd className="text-ink">{fair?.nonce ?? 0}</dd>
        </div>
      </dl>

      <label className="mt-3 block text-[11px] uppercase tracking-wide text-muted">Client seed</label>
      <input
        value={clientSeed}
        onChange={(event) => onClientSeedChange(event.target.value)}
        placeholder="optional"
        className="mt-1 w-full rounded-xl border border-line bg-panel2 px-3 py-2 font-mono text-xs text-ink outline-none focus:border-primary-light/60"
      />
      <p className="mt-2 text-[11px] leading-relaxed text-muted">
        A new client seed resets the nonce. The server seed is revealed with each settled round so the result can be
        recomputed independently; the hash above was committed before the bet.
      </p>

      {verification && (
        <div
          className={`mt-3 rounded-xl border p-3 text-[11px] leading-relaxed ${
            verification.valid ? "border-up/30 bg-up/10 text-up" : "border-down/30 bg-down/10 text-down"
          }`}
        >
          {verification.valid ? "✓ Commitment and outcome verified" : "✗ Verification failed"} — {verification.note}
        </div>
      )}

      {selectedRound && (
        <div className="mt-3 border-t border-line pt-3 text-[11px] text-muted">
          <div className="text-ink">
            {selectedRound.game} · {selectedRound.bet.toFixed(2)} → {selectedRound.payout.toFixed(2)}
          </div>
          <div className="mt-1 font-mono">
            nonce {selectedRound.nonce} · seed {selectedRound.serverSeed.slice(0, 12)}…
          </div>
          <div className="mt-1 font-mono text-[10px] break-all">{selectedRound.serverSeedHash}</div>
        </div>
      )}
    </section>
  );
}

export function HistoryTable({
  rounds,
  selectedId,
  onSelect,
}: {
  rounds: CasinoRound[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <section className="rounded-2xl border border-line bg-panel p-5">
      <h2 className="text-sm font-semibold text-ink">Recent rounds</h2>
      {rounds.length === 0 ? (
        <p className="mt-3 text-xs text-muted">No rounds yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {rounds.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                onClick={() => onSelect(row.id)}
                className={`flex w-full items-center justify-between gap-3 py-2 text-left text-xs hover:bg-panel2/60 ${
                  selectedId === row.id ? "text-ink" : "text-muted"
                }`}
              >
                <span className="font-mono">
                  {row.game} {row.won ? "+" : ""}
                  {row.payout.toFixed(2)}
                </span>
                <span className="font-mono">{row.bet.toFixed(2)}</span>
                <span className="hidden sm:inline">{formatDateTime(row.createdAt)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}