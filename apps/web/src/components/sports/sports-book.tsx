"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { sportsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime, formatMoney } from "@/lib/format";
import type { SportSummary, SportsBet, SportsEvent, SportsMarket, SportsSelection } from "@/lib/types";
import { Art } from "@/components/ui/art";
import { CircleDollarSign, LogIn, Search, Trophy, Wallet, X } from "lucide-react";

type FilterStatus = "ALL" | "UPCOMING" | "LIVE" | "FINISHED";
type BetTab = "open" | "history";

interface SlipItem {
  selection: SportsSelection;
  eventId: string;
  eventName: string;
  leagueName: string;
  marketTitle: string;
}

const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

const resultBadge = (result: string | null) => {
  if (result === "WON") return <Badge variant="green">Won</Badge>;
  if (result === "LOST") return <Badge variant="red">Lost</Badge>;
  if (result === "PUSH") return <Badge variant="gold">Push</Badge>;
  if (result === "VOID") return <Badge>Void</Badge>;
  return null;
};

const betBadge = (bet: SportsBet) => {
  if (bet.status === "CASHED_OUT") return <Badge variant="gold">Cashed out</Badge>;
  if (bet.status === "VOID") return <Badge>Void</Badge>;
  if (bet.result === "WON") return <Badge variant="green">Won</Badge>;
  if (bet.result === "LOST") return <Badge variant="red">Lost</Badge>;
  if (bet.result === "PUSH") return <Badge variant="gold">Push</Badge>;
  return <Badge variant="blue">Open</Badge>;
};

export function SportsBook() {
  const params = useParams<{ lng: string }>();
  const locale = params?.lng ?? "en";
  const { user } = useAuth();

  const [events, setEvents] = useState<SportsEvent[]>([]);
  const [sports, setSports] = useState<SportSummary[]>([]);
  const [sport, setSport] = useState("ALL");
  const [status, setStatus] = useState<FilterStatus>("LIVE");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [slip, setSlip] = useState<SlipItem[]>([]);
  const [stake, setStake] = useState("10");
  const [placing, setPlacing] = useState(false);
  const [cashingOut, setCashingOut] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [message, setMessage] = useState("");
  const [betsTab, setBetsTab] = useState<BetTab>("open");
  const [bets, setBets] = useState<SportsBet[]>([]);

  const demoBalance = useMemo(() => {
    const wallet = user?.wallets.find((entry) => entry.accountType === "DEMO");
    return wallet ? Number(wallet.balance) : 0;
  }, [user]);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await sportsApi.list({
        sport: sport === "ALL" ? undefined : sport,
        status: status === "ALL" ? undefined : status.toLowerCase(),
        query: query.trim() || undefined,
        limit: 60,
      });
      setEvents(data.events);
      setSports(data.sports);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sports");
    } finally {
      setLoading(false);
    }
  }, [sport, status, query]);

  const loadBets = useCallback(
    async (showError = true) => {
      if (!user) {
        setBets([]);
        return;
      }
      try {
        const data = await sportsApi.bets(betsTab === "open" ? "open" : "all");
        setBets(data);
        if (showError) setError("");
      } catch (err) {
        if (showError) setError(err instanceof Error ? err.message : "Failed to load bets");
      }
    },
    [betsTab, user],
  );

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  useEffect(() => {
    void loadBets();
  }, [loadBets, user]);

  useEffect(() => {
    const timer = setInterval(() => {
      void loadEvents();
      if (user) void loadBets(false);
    }, 20_000);
    return () => clearInterval(timer);
  }, [loadEvents, loadBets, user]);

  const visibleBets = useMemo(() => {
    if (betsTab === "open") return bets.filter((bet) => bet.status === "OPEN");
    return bets.filter((bet) => bet.status !== "OPEN");
  }, [bets, betsTab]);

  const slipOdds = useMemo(
    () => round2(slip.reduce((product, item) => product * item.selection.odds, 1)),
    [slip],
  );
  const stakeValue = Number(stake);
  const validStake = Number.isFinite(stakeValue) && stakeValue >= 1 && stakeValue <= 5000;
  const potential = round2(stakeValue * slipOdds);

  const addSelection = (event: SportsEvent, market: SportsMarket, selection: SportsSelection) => {
    if (event.status === "FINISHED" || event.status === "ABANDONED" || event.status === "CANCELLED") return;
    if (market.status !== "OPEN") return;
    setSlip((current) =>
      current.some((item) => item.selection.id === selection.id)
        ? current
        : [
            ...current,
            {
              selection,
              eventId: event.id,
              eventName: `${event.homeTeam} vs ${event.awayTeam}`,
              leagueName: event.league.name,
              marketTitle: market.title,
            },
          ],
    );
    setActionError("");
    setMessage("");
  };

  const removeSelection = (selectionId: string) => {
    setSlip((current) => current.filter((item) => item.selection.id !== selectionId));
  };

  const placeBet = async () => {
    if (!user) {
      setActionError("Log in to place bets.");
      return;
    }
    if (slip.length === 0) return;
    if (!validStake) {
      setActionError("Enter a stake between $1.00 and $5,000.00.");
      return;
    }
    setPlacing(true);
    setActionError("");
    setMessage("");
    try {
      const bet = await sportsApi.place({
        stake: stakeValue,
        selectionIds: slip.map((item) => item.selection.id),
        idempotencyKey: `web-${crypto.randomUUID()}`,
        note: "Sportsbook bet",
      });
      setSlip([]);
      setStake("10");
      setMessage(`Bet placed · ${formatMoney(bet.potentialPayout)} potential return.`);
      await Promise.all([loadEvents(), loadBets()]);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not place the bet.");
    } finally {
      setPlacing(false);
    }
  };

  const cashOut = async (bet: SportsBet) => {
    setCashingOut(bet.id);
    setActionError("");
    setMessage("");
    try {
      const updated = await sportsApi.cashout(bet.id);
      setMessage(`Cashed out ${formatMoney(updated.cashOutAmount ?? updated.payout)}.`);
      await Promise.all([loadEvents(), loadBets()]);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not cash out the bet.");
    } finally {
      setCashingOut(null);
    }
  };

  const maxStake = round2(Math.min(5000, Math.floor(demoBalance * 100) / 100));

  return (
    <div className="min-h-screen bg-bg text-ink">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary-light">
              Sportsbook · Simulated feed
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Live markets</h1>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              Pre-match and in-play odds from a simulator. Every selection is a normal market bet; cash-out is
              priced server-side before settlement.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {user ? (
              <Badge variant="gold">
                <Wallet className="h-3.5 w-3.5" /> DEMO ${formatMoney(demoBalance)}
              </Badge>
            ) : (
              <Link href={`/${locale}/login`}>
                <Button size="sm">
                  <LogIn className="h-4 w-4" /> Log in
                </Button>
              </Link>
            )}
          </div>
        </header>

        <div className="relative mt-4 h-[220px] overflow-hidden rounded-3xl border border-line sm:h-[280px]">
          <Art src="sports-illustration.svg" alt="" decorative className="h-full w-full object-cover animate-float-slow" eager />
          <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full border border-line bg-bg/85 px-3 py-1.5 text-[11px] font-medium text-ink backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-up" /> Simulated odds
          </div>
        </div>

        {!user && (
          <Card className="mt-4 flex flex-wrap items-center justify-between gap-3 p-4">
            <p className="text-sm text-muted">
              Browsing is open. Demo wallets are required to place bets, cash out and see bet history.
            </p>
            <div className="flex gap-2">
              <Link href={`/${locale}/login`}>
                <Button variant="secondary" size="sm">
                  Log in
                </Button>
              </Link>
              <Link href={`/${locale}/signup`}>
                <Button size="sm">Create demo account</Button>
              </Link>
            </div>
          </Card>
        )}

        {error && (
          <div className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-down/30 bg-down/10 p-3 text-sm text-down">
            <span>{error}</span>
            <button className="font-semibold" onClick={() => setError("")} aria-label="Dismiss error">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_22rem]">
          <section aria-label="Sports events">
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setSport("ALL")}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  sport === "ALL"
                    ? "border-accent bg-accent/15 text-ink"
                    : "border-line bg-panel text-muted hover:text-ink"
                }`}
              >
                All sports
              </button>
              {sports.map((entry) => (
                <button
                  key={entry.code}
                  onClick={() => setSport(entry.code)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    sport === entry.code
                      ? "border-accent bg-accent/15 text-ink"
                      : "border-line bg-panel text-muted hover:text-ink"
                  }`}
                >
                  {entry.name}
                </button>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1">
                {(["ALL", "UPCOMING", "LIVE", "FINISHED"] as FilterStatus[]).map((entry) => (
                  <button
                    key={entry}
                    onClick={() => setStatus(entry)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      status === entry
                        ? "bg-panel2 text-ink"
                        : "text-muted hover:text-ink"
                    }`}
                  >
                    {entry === "ALL" ? "All" : entry === "UPCOMING" ? "Upcoming" : entry === "LIVE" ? "Live" : "Finished"}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <Search className="h-4 w-4 text-muted" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search teams or leagues"
                  className="max-w-[16rem]"
                />
              </div>
            </div>

            <div className="mt-4 grid gap-3">
              {loading && events.length === 0 ? (
                <Card className="h-40 animate-pulse bg-panel/60" />
              ) : events.length === 0 ? (
                <Card className="p-8 text-center text-sm text-muted">
                  No events match this filter. Try another sport or status.
                </Card>
              ) : (
                events.map((event) => (
                  <EventCard key={event.id} event={event} onSelect={addSelection} />
                ))
              )}
            </div>
          </section>

          <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
            <Card className="p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  <CircleDollarSign className="h-4 w-4 text-primary-light" /> Bet slip
                </h2>
                <Badge variant="default">{slip.length} selection{slip.length === 1 ? "" : "s"}</Badge>
              </div>

              {slip.length === 0 ? (
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  Tap any odds to add it. Combine selections from different events for an accumulator.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {slip.map((item) => (
                    <li key={item.selection.id} className="rounded-xl border border-line bg-panel2/70 p-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-ink">{item.selection.name}</p>
                          <p className="truncate text-[11px] text-muted">
                            {item.eventName} · {item.leagueName} · {item.marketTitle}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="font-mono text-sm font-semibold text-ink">
                            {item.selection.odds.toFixed(2)}
                          </span>
                          <button
                            onClick={() => removeSelection(item.selection.id)}
                            className="rounded p-1 text-muted hover:bg-white/5 hover:text-ink"
                            aria-label="Remove selection"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <label className="mt-4 block text-[11px] font-semibold uppercase tracking-wide text-muted" htmlFor="stake">
                Stake
              </label>
              <Input
                id="stake"
                type="number"
                min={1}
                max={5000}
                step={0.01}
                value={stake}
                onChange={(event) => setStake(event.target.value)}
              />
              <div className="mt-2 flex flex-wrap gap-1">
                {[5, 10, 25, 50].map((amount) => (
                  <button
                    key={amount}
                    onClick={() => setStake(String(amount))}
                    className="rounded-lg border border-line px-2 py-1 text-[11px] font-semibold text-muted hover:text-ink"
                  >
                    ${amount}
                  </button>
                ))}
                <button
                  onClick={() => setStake(String(maxStake))}
                  className="rounded-lg border border-line px-2 py-1 text-[11px] font-semibold text-muted hover:text-ink"
                >
                  Max
                </button>
              </div>

              <div className="mt-4 space-y-1.5 border-t border-line/70 pt-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted">Total odds</span>
                  <span className="font-mono font-semibold">{slipOdds.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Potential return</span>
                  <span className="font-mono font-semibold">{formatMoney(validStake ? potential : 0)}</span>
                </div>
              </div>

              <Button className="mt-4 w-full" onClick={placeBet} disabled={placing || slip.length === 0 || !user}>
                {placing ? "Placing..." : user ? "Place bet" : "Log in to place"}
              </Button>
              {!user && (
                <p className="mt-2 text-center text-[11px] text-muted">
                  <Link href={`/${locale}/login`} className="underline">
                    Log in
                  </Link>{" "}
                  or{" "}
                  <Link href={`/${locale}/signup`} className="underline">
                    create a demo account
                  </Link>
                  .
                </p>
              )}
              {actionError && <p className="mt-2 text-xs text-down">{actionError}</p>}
              {message && <p className="mt-2 text-xs text-up">{message}</p>}
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  <Trophy className="h-4 w-4 text-gold" /> My bets
                </h2>
                <div className="flex gap-1">
                  <button
                    onClick={() => setBetsTab("open")}
                    className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                      betsTab === "open" ? "bg-panel2 text-ink" : "text-muted"
                    }`}
                  >
                    Open
                  </button>
                  <button
                    onClick={() => setBetsTab("history")}
                    className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                      betsTab === "history" ? "bg-panel2 text-ink" : "text-muted"
                    }`}
                  >
                    History
                  </button>
                </div>
              </div>

              {!user ? (
                <p className="mt-3 text-sm text-muted">Log in to see your bets.</p>
              ) : visibleBets.length === 0 ? (
                <p className="mt-3 text-sm text-muted">
                  {betsTab === "open" ? "No open bets. Add odds to your slip to get started." : "No settled or cashed-out bets yet."}
                </p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {visibleBets.map((bet) => (
                    <li key={bet.id} className="rounded-xl border border-line bg-panel2/50 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-ink">
                            {bet.selections.length} selection{bet.selections.length === 1 ? "" : "s"} ·{" "}
                            {formatMoney(bet.stake)} stake
                          </p>
                          <p className="text-[11px] text-muted">{formatDateTime(bet.placedAt)}</p>
                        </div>
                        {betBadge(bet)}
                      </div>
                      <ul className="mt-2 space-y-1">
                        {bet.selections.map((selection) => (
                          <li key={selection.id} className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="min-w-0 truncate text-muted">
                              {selection.name} <span className="text-ink/70">· {selection.eventName}</span>
                            </span>
                            <span className="flex shrink-0 items-center gap-1 font-mono text-muted">
                              {selection.odds.toFixed(2)}
                              {resultBadge(selection.result)}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-2 flex items-center justify-between border-t border-line/60 pt-2 text-[11px]">
                        <span className="text-muted">
                          {bet.status === "CASHED_OUT"
                            ? "Cash-out"
                            : bet.result === "WON"
                              ? "Payout"
                              : bet.result === "LOST"
                                ? "Result"
                                : "Potential"}
                        </span>
                        <span className="font-mono font-semibold text-ink">
                          {bet.status === "CASHED_OUT"
                            ? formatMoney(bet.cashOutAmount ?? bet.payout)
                            : bet.result === "WON"
                              ? formatMoney(bet.payout)
                              : bet.result === "LOST"
                                ? formatMoney(0)
                                : formatMoney(bet.potentialPayout)}
                        </span>
                      </div>
                      {bet.status === "OPEN" && (
                        <Button
                          variant="secondary"
                          size="sm"
                          className="mt-2 w-full"
                          onClick={() => cashOut(bet)}
                          disabled={cashingOut === bet.id}
                        >
                          {cashingOut === bet.id ? "Processing..." : "Cash out"}
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </aside>
        </div>
      </div>
    </div>
  );
}

function EventCard({
  event,
  onSelect,
}: {
  event: SportsEvent;
  onSelect: (event: SportsEvent, market: SportsMarket, selection: SportsSelection) => void;
}) {
  const live = event.status === "IN_PROGRESS";
  const closed =
    event.status === "FINISHED" || event.status === "ABANDONED" || event.status === "CANCELLED";

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-xs font-semibold text-ink">{event.league.name}</span>
          {live ? (
            <Badge variant="blue">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" /> Live
            </Badge>
          ) : closed ? (
            <Badge variant="gold">Final</Badge>
          ) : (
            <Badge variant="default">Upcoming</Badge>
          )}
        </div>
        <span className="shrink-0 font-mono text-xs text-muted">
          {live || closed
            ? `${event.homeScore} - ${event.awayScore}`
            : formatDateTime(event.startTime)}
        </span>
      </div>

      <div className="px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">{event.homeTeam}</p>
            <p className="truncate text-sm text-muted">{event.awayTeam}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="font-mono text-lg font-semibold text-ink">
              {live || closed ? `${event.homeScore} : ${event.awayScore}` : "—"}
            </p>
            {live && <p className="text-[10px] uppercase tracking-wide text-muted">Live</p>}
          </div>
        </div>

        <div className="mt-3 grid gap-2">
          {event.markets.map((market) => (
            <div key={market.id} className="rounded-xl border border-line/70 bg-panel2/50 p-2">
              <div className="mb-1 flex items-center justify-between gap-2 px-1">
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                  {market.title}
                  {market.line !== null ? ` ${market.line}` : ""}
                </span>
                {market.status !== "OPEN" && <span className="text-[10px] uppercase text-muted">Closed</span>}
              </div>
              <div className="grid grid-cols-2 gap-1">
                {market.selections.map((selection) => {
                  const disabled = closed || market.status !== "OPEN" || selection.result !== null;
                  return (
                    <button
                      key={selection.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => onSelect(event, market, selection)}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-2 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                        selection.result === "WON"
                          ? "border-up/40 bg-up/10"
                          : selection.result === "LOST"
                            ? "border-down/30 bg-down/5"
                            : selection.result === "PUSH"
                              ? "border-gold/40 bg-gold/10"
                              : "border-line bg-panel hover:border-accent/40 hover:bg-accent/5"
                      }`}
                    >
                      <span className="truncate text-xs text-ink">{selection.name}</span>
                      <span className="shrink-0 font-mono text-xs font-semibold text-ink">
                        {selection.odds.toFixed(2)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}