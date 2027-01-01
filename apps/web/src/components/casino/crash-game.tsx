"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { API_BASE, apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatMoney } from "@/lib/format";
import { verifyRound } from "@/lib/fair";
import type { CasinoRound, ProvablyFair } from "@/lib/types";
import { FairPanel, HistoryTable } from "./casino-game";

const HARD_MIN_CASHOUT = 3.3;

type Verification = { valid: boolean; seedHashMatches: boolean; note: string } | null;

export function CrashGame() {
  const { user, refresh, loading: authLoading } = useAuth();
  const wallet = useMemo(() => user?.wallets.find((w) => w.accountType === "DEMO"), [user]);

  const [balance, setBalance] = useState(0);
  const [bet, setBet] = useState(10);
  const [autoCashout, setAutoCashout] = useState(2);
  const [hardMode, setHardMode] = useState(true);

  const [round, setRound] = useState<CasinoRound | null>(null);
  const [history, setHistory] = useState<CasinoRound[]>([]);
  const [fair, setFair] = useState<ProvablyFair | null>(null);
  const [clientSeed, setClientSeed] = useState("");

  const [status, setStatus] = useState<"idle" | "running" | "settled">("idle");
  const [multiplier, setMultiplier] = useState(1);
  const [placing, setPlacing] = useState(false);
  const [cashing, setCashing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [verification, setVerification] = useState<Verification>(null);
  const [verifying, setVerifying] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const restoredRef = useRef(false);

  const streamRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      streamRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (wallet) setBalance(Number(wallet.balance));
  }, [wallet]);

  const loadHistory = useCallback(async () => {
    try {
      const rows = await apiFetch<CasinoRound[]>("/casino/history?limit=30");
      const settled = rows.filter(
        (row) => row.game === "CRASH" && row.status !== "RUNNING" && row.crashPoint !== null,
      );
      setHistory(settled);
      setSelectedId((current) => current ?? settled[0]?.id ?? null);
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

  const applyFinal = useCallback(
    async (row: CasinoRound) => {
      if (!mountedRef.current) return;
      setRound(row);
      setStatus("settled");
      setMultiplier(row.won && row.multiplier > 0 ? row.multiplier : 1);
      const crash = Number(row.crashPoint ?? 0);
      setNotice(
        row.won
          ? `Cashed out at ${(row.multiplier ?? 0).toFixed(2)}x · won ${formatMoney(row.payout)}`
          : `Busted at ${crash.toFixed(2)}x · lost ${formatMoney(row.bet)}`,
      );
      setVerification(null);
      await refresh();
      await Promise.all([loadHistory(), loadFair()]);
    },
    [refresh, loadHistory, loadFair],
  );

  const subscribe = useCallback(
    async (roundId: string) => {
      streamRef.current?.abort();
      const controller = new AbortController();
      streamRef.current = controller;
      let finished = false;

      const finish = async (row: CasinoRound) => {
        if (finished) return;
        finished = true;
        streamRef.current?.abort();
        await applyFinal(row);
      };

      try {
        const response = await fetch(`${API_BASE}/api/casino/crash/${roundId}/stream`, {
          credentials: "include",
          signal: controller.signal,
        });
        if (!response.ok || !response.body) throw new Error("Stream unavailable");
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let separator: number;
          while ((separator = buffer.indexOf("\n\n")) >= 0) {
            const raw = buffer.slice(0, separator);
            buffer = buffer.slice(separator + 2);
            const line = raw.split("\n").find((entry) => entry.startsWith("data:"));
            if (!line) continue;
            const payload = JSON.parse(line.slice(5).trim()) as CasinoRound;
            if (payload.status === "SETTLED" || payload.settledAt) {
              await finish(payload);
              return;
            }
            if (typeof payload.multiplier === "number") setMultiplier(payload.multiplier);
          }
        }
      } catch {
        // Fall through to polling; the server still settles the round.
      }

      if (finished) return;
      for (let attempt = 0; attempt < 120; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        if (!mountedRef.current || finished) return;
        try {
          const row = await apiFetch<CasinoRound>(`/casino/crash/${roundId}`);
          if (row.status === "SETTLED") {
            await finish(row);
            return;
          }
          if (typeof row.multiplier === "number") setMultiplier(row.multiplier);
        } catch {
          // Keep polling; the round settles server-side regardless.
        }
      }
    },
    [applyFinal],
  );

  // Rehydrate a round that is still running after a reload/reconnect.
  const restoreActive = useCallback(async () => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    try {
      const row = await apiFetch<CasinoRound>("/casino/crash/current");
      if (!mountedRef.current) return;
      if (row.status === "SETTLED") {
        setRound(row);
        setSelectedId(row.id);
        await applyFinal(row);
        return;
      }
      setRound(row);
      setSelectedId(row.id);
      setStatus("running");
      setMultiplier(row.multiplier ?? 1);
      setNotice("Resumed your running round.");
      await refresh();
      await subscribe(row.id);
    } catch (caught) {
      // No active round is the normal case on a fresh page.
      if (caught instanceof ApiError && caught.status === 404) return;
      setError(caught instanceof Error ? caught.message : "Could not resume your round.");
    }
  }, [applyFinal, refresh, subscribe]);

  useEffect(() => {
    let cancelled = false;
    apiFetch<{ harshMode: boolean; lossRate: number }>("/casino/config")
      .then((data) => {
        if (cancelled) return;
        setHardMode(data.harshMode);
        setAutoCashout(data.harshMode ? HARD_MIN_CASHOUT : 2);
      })
      .catch(() => {
        // Keep the hard defaults if the config is unavailable.
      });
    if (authLoading) return;
    setLoading(false);
    void loadHistory();
    void loadFair();
    void restoreActive();
    return () => {
      cancelled = true;
      restoredRef.current = false;
    };
  }, [authLoading, loadHistory, loadFair, restoreActive]);

  const start = async () => {
    setError("");
    setNotice("");
    if (status === "running") return;
    const amount = Number.isFinite(bet) ? Math.round(bet * 100) / 100 : 0;
    if (!Number.isFinite(amount) || amount < 0.1) {
      setError("Minimum bet is USD 0.10.");
      return;
    }
    if (amount > balance) {
      setError("Insufficient demo balance.");
      return;
    }
    if (hardMode && autoCashout < HARD_MIN_CASHOUT - 1e-9) {
      setError("Demo hard mode requires auto cash-out at 3.30x or higher.");
      return;
    }
    setPlacing(true);
    try {
      const created = await apiFetch<CasinoRound>("/casino/crash", {
        method: "POST",
        body: JSON.stringify({
          bet: amount,
          autoCashout,
          clientSeed: clientSeed || undefined,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      setRound(created);
      setSelectedId(created.id);
      setStatus("running");
      setMultiplier(1);
      setNotice(`Round running · auto cash-out ${autoCashout.toFixed(2)}x`);
      await refresh();
      await Promise.all([loadHistory(), loadFair()]);
      await subscribe(created.id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not start the round.");
    } finally {
      setPlacing(false);
    }
  };

  const cashOut = async () => {
    if (status !== "running" || !round) return;
    setCashing(true);
    setError("");
    try {
      const settled = await apiFetch<CasinoRound>(`/casino/crash/${round.id}/cashout`, { method: "POST" });
      streamRef.current?.abort();
      await applyFinal(settled);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not cash out.");
    } finally {
      setCashing(false);
    }
  };

  const selectedRound = useMemo(
    () => history.find((row) => row.id === selectedId) ?? round,
    [history, round, selectedId],
  );

  const verifySelected = async () => {
    if (!selectedRound) return;
    if (selectedRound.status !== "SETTLED") {
      setVerification({ valid: false, seedHashMatches: false, note: "This round has not settled yet." });
      return;
    }
    setVerifying(true);
    setVerification(null);
    try {
      const result = await verifyRound({
        game: "CRASH",
        params: { autoCashout: selectedRound.autoCashout ?? Number((selectedRound.result as Record<string, unknown>).autoCashout ?? 2) },
        serverSeed: selectedRound.serverSeed,
        serverSeedHash: selectedRound.serverSeedHash,
        clientSeed: selectedRound.clientSeed,
        nonce: selectedRound.nonce,
        won: selectedRound.won,
        multiplier: selectedRound.multiplier,
        payout: selectedRound.payout,
        bet: selectedRound.bet,
        result: selectedRound.result,
        startedAt: selectedRound.startedAt,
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

  const amount = Number.isFinite(bet) ? Math.round(bet * 100) / 100 : 0;
  const money = (value: number) => formatMoney(value);
  const settledRound = round?.status === "SETTLED" ? round : null;
  const displayed = status === "running" ? multiplier : settledRound ? (settledRound.won ? settledRound.multiplier : Number(settledRound.crashPoint ?? 0)) : 1;
  const trackMax = Math.max(2, autoCashout, status === "running" ? displayed * 1.25 : 2, settledRound?.crashPoint ?? 0);
  const pct = (value: number) => Math.min(100, Math.max(0, ((value - 1) / Math.max(0.01, trackMax - 1)) * 100));
  const targetPct = pct(autoCashout);
  const ballPct = pct(displayed);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 lg:px-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted">Casino / Crash</p>
          <h1 className="mt-1 text-2xl font-semibold text-ink">Crash</h1>
          <p className="mt-1 max-w-xl text-sm text-muted">
            Place a bet, set an auto cash-out and watch the multiplier. The server cashes you out at your target or
            when you press Cash out; the round busts first. Every round is provable from its seed.
          </p>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <div className="text-right">
            <div className="text-[11px] uppercase tracking-wide text-muted">Demo balance</div>
            <div className="font-mono text-ink">{formatMoney(balance)}</div>
          </div>
          <span className="rounded-full border border-line bg-panel2 px-3 py-1 text-xs text-muted">
            RTP 99.00% · edge 1%
          </span>
        </div>
      </header>

      {hardMode && (
        <div className="mb-4 rounded-2xl border border-gold/30 bg-gold/10 px-4 py-3 text-sm text-ink">
          <span className="font-semibold">Demo hard mode on.</span> Crash auto cash-out must be at least{" "}
          {HARD_MIN_CASHOUT.toFixed(2)}x (about 30% win chance), so a typical round loses. Seeds stay verifiable.
        </div>
      )}

      {authLoading ? (
        <div className="h-72 animate-pulse rounded-2xl border border-line bg-panel" />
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
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                    status === "running"
                      ? "border-up/30 bg-up/10 text-up"
                      : settledRound
                        ? settledRound.won
                          ? "border-up/30 bg-up/10 text-up"
                          : "border-down/30 bg-down/10 text-down"
                        : "border-line bg-panel2 text-muted"
                  }`}
                >
                  {status === "running"
                    ? "Live"
                    : settledRound
                      ? settledRound.won
                        ? "Won"
                        : "Busted"
                      : "Idle"}
                </span>
              </div>

              <div className="py-6 text-center">
                <div className="font-mono text-6xl font-semibold tabular-nums text-ink lg:text-7xl">
                  {displayed.toFixed(2)}x
                </div>
                <div className="mt-2 text-sm text-muted">
                  {status === "running"
                    ? `Auto cash-out ${autoCashout.toFixed(2)}x`
                    : settledRound
                      ? settledRound.won
                        ? `Paid ${formatMoney(settledRound.payout)}`
                        : `Busted at ${Number(settledRound.crashPoint ?? 0).toFixed(2)}x`
                      : "Place a bet to start a round"}
                </div>
              </div>

              <div className="relative mx-auto mt-2 max-w-md">
                <div className="h-2 rounded-full bg-panel2">
                  <div
                    className="h-2 rounded-full bg-primary-light/70 transition-[width] duration-150"
                    style={{ width: `${ballPct}%` }}
                  />
                </div>
                <div
                  className="absolute top-1/2 h-4 w-1 -translate-y-1/2 rounded bg-gold"
                  style={{ left: `calc(${targetPct}% - 2px)` }}
                  title={`Auto cash-out ${autoCashout.toFixed(2)}x`}
                />
                <div
                  className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-primary-light"
                  style={{ left: `calc(${ballPct}% - 8px)` }}
                  title={`Multiplier ${displayed.toFixed(2)}x`}
                />
                <div className="mt-3 flex justify-between text-[11px] text-muted">
                  <span>1.00x</span>
                  <span>{autoCashout.toFixed(2)}x target</span>
                  <span>{trackMax.toFixed(2)}x</span>
                </div>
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

                <label className="mt-4 block text-[11px] uppercase tracking-wide text-muted">
                  Auto cash-out (x)
                </label>
                <input
                  type="number"
                  min={hardMode ? HARD_MIN_CASHOUT : 1.01}
                  max={1000}
                  step={0.01}
                  value={autoCashout}
                  onChange={(event) => setAutoCashout(Number(event.target.value))}
                  className="mt-1 w-full rounded-xl border border-line bg-panel2 px-3 py-2 font-mono text-ink outline-none focus:border-primary-light/60"
                />

                <div className="mt-4 space-y-1 border-t border-line pt-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted">Potential return</span>
                    <span className="font-mono text-ink">
                      {money(Math.floor(amount * autoCashout))}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted">Win chance (approx.)</span>
                    <span className="font-mono text-ink">{(99 / autoCashout).toFixed(2)}%</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={placing || status === "running"}
                  onClick={() => void start()}
                  className="mt-4 w-full rounded-xl bg-primary-light px-4 py-3 text-sm font-semibold text-white transition-opacity disabled:opacity-50"
                >
                  {status === "running" ? "Round running…" : placing ? "Starting…" : `Place ${money(amount)} bet`}
                </button>
                {status === "running" && (
                  <>
                    <button
                      type="button"
                      disabled={cashing || (hardMode && multiplier < HARD_MIN_CASHOUT - 1e-9)}
                      onClick={() => void cashOut()}
                      className="mt-2 w-full rounded-xl border border-up/40 bg-up/10 px-4 py-3 text-sm font-semibold text-up transition-opacity disabled:opacity-50"
                    >
                      {cashing ? "Cashing out…" : `Cash out at ${multiplier.toFixed(2)}x`}
                    </button>
                    {hardMode && multiplier < HARD_MIN_CASHOUT - 1e-9 && (
                      <p className="mt-1 text-[11px] text-muted">
                        Hard mode: cash out at {HARD_MIN_CASHOUT.toFixed(2)}x or higher.
                      </p>
                    )}
                  </>
                )}
                {error && <p className="mt-2 text-xs text-down">{error}</p>}
                {notice && <p className="mt-2 text-xs text-up">{notice}</p>}
                <p className="mt-3 text-[11px] leading-relaxed text-muted">
                  Simulation mode. The server settles at your auto cash-out, your manual Cash out, or the bust point, then
                  reveals the server seed so the round can be recomputed.
                </p>
              </div>
            </aside>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_22rem]">
            <FairPanel
              fair={fair}
              clientSeed={clientSeed}
              onClientSeedChange={setClientSeed}
              selectedRound={selectedRound ?? null}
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

      {!loading && !user && (
        <p className="mt-4 text-center text-[11px] text-muted">
          <a className="text-primary-light" href="/en/login">
            Sign in
          </a>{" "}
          to play with the demo wallet. History is shown only for your account.
        </p>
      )}
    </div>
  );
}