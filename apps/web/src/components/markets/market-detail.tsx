"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Loader2,
  RefreshCw,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { marketsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Market, MarketBook, MarketOrder, MarketPosition, OrderSide, OrderType } from "@/lib/types";
import { countdown, formatDateTime, formatMoney } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

function formatPrice(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "—";
  return `$${(cents / 100).toFixed(2)}`;
}

function priceSuffix(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "—";
  return `${cents.toFixed(0)}¢`;
}

function statusNotice(market: Market): string | null {
  if (market.status === "RESOLVED") {
    const winning = market.outcomes.find((outcome) => outcome.id === market.resolvedOutcomeId);
    return `This market is resolved. ${winning ? `${winning.label} won` : "The outcome was set"} — positions settled at $1.00 per winning share.`;
  }
  if (market.status === "CANCELLED") return "This market was cancelled. Costs are refunded and open orders were cancelled.";
  if (market.status === "CLOSED") return "Trading is closed for this market. Resolution is pending.";
  return null;
}

export function MarketDetail() {
  const params = useParams<{ lng: string; slug: string }>();
  const locale = params?.lng ?? "en";
  const { user, refresh } = useAuth();
  const slug = params?.slug ?? "";

  const [market, setMarket] = useState<Market | null>(null);
  const [orders, setOrders] = useState<MarketOrder[]>([]);
  const [positions, setPositions] = useState<MarketPosition[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedOutcome, setSelectedOutcome] = useState("");
  const [side, setSide] = useState<OrderSide>("BUY");
  const [type, setType] = useState<OrderType>("LIMIT");
  const [price, setPrice] = useState<number | "">(50);
  const [amount, setAmount] = useState<number | "">(10);
  const [placing, setPlacing] = useState(false);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError("");
      try {
        const data = user ? await marketsApi.getMine(slug) : await marketsApi.get(slug);
        setMarket(data);
        const [allOrders, allPositions] = await Promise.all([
          marketsApi.orders("all"),
          marketsApi.positions(data.id),
        ]);
        setOrders(allOrders.filter((order) => order.marketId === data.id));
        setPositions(allPositions.filter((position) => position.marketId === data.id));
        if (!selectedOutcome && data.outcomes.length > 0) setSelectedOutcome(data.outcomes[0].id);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load market");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [slug, user, selectedOutcome],
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const timer = setInterval(() => void load(true), 6000);
    return () => clearInterval(timer);
  }, [load]);

  const outcome = useMemo(
    () => market?.outcomes.find((item) => item.id === selectedOutcome) ?? market?.outcomes[0] ?? null,
    [market, selectedOutcome],
  );

  const book: MarketBook = (outcome ? market?.book[outcome.id] : undefined) ?? { bids: [], asks: [] };
  const marketOrders = orders.filter((order) => order.status === "OPEN" || order.status === "PARTIALLY_FILLED");
  const marketPositions = positions.filter((position) => position.marketId === market?.id);

  const priceCents = useMemo(() => {
    if (type === "LIMIT") return Number(price);
    if (side === "BUY") return outcome?.bestAsk ?? outcome?.price ?? 50;
    return outcome?.bestBid ?? outcome?.price ?? 50;
  }, [type, price, side, outcome]);

  const amountNumber = Number(amount) || 0;
  const previewShares = priceCents > 0 ? amountNumber / (priceCents / 100) : 0;
  const previewPayout = side === "SELL" ? amountNumber : previewShares;
  const demoWallet = user?.wallets?.find((wallet) => wallet.accountType === "DEMO") ?? user?.wallets?.[0];
  const balance = demoWallet ? Number(demoWallet.balance) : 0;
  const positionShares = marketPositions
    .filter((position) => position.outcomeId === outcome?.id)
    .reduce((sum, position) => sum + position.shares, 0);
  const lockedBalance = marketOrders
    .filter((order) => order.side === "BUY" && order.marketId === market?.id)
    .reduce((sum, order) => sum + order.remainingAmount, 0);

  function chooseOutcome(outcomeId: string) {
    setSelectedOutcome(outcomeId);
    const next = market?.outcomes.find((item) => item.id === outcomeId);
    if (!next) return;
    if (type === "LIMIT") {
      setPrice(side === "BUY" ? next.bestAsk ?? next.price ?? 50 : next.bestBid ?? next.price ?? 50);
    }
  }

  function changeSide(next: OrderSide) {
    setSide(next);
    const current = market?.outcomes.find((item) => item.id === (selectedOutcome || market?.outcomes[0]?.id));
    if (current) setPrice(next === "BUY" ? current.bestAsk ?? current.price ?? 50 : current.bestBid ?? current.price ?? 50);
  }

  function changeType(next: OrderType) {
    if (next === "MARKET" && side === "SELL") return;
    setType(next);
  }

  async function handlePlace() {
    if (!user) {
      setNotice("Log in to place orders.");
      return;
    }
    if (!market || market.status !== "OPEN") {
      setNotice("This market is not open for orders.");
      return;
    }
    if (!selectedOutcome) {
      setNotice("Choose an outcome first.");
      return;
    }
    if (amountNumber < 1) {
      setNotice("Enter an amount of at least $1.00.");
      return;
    }
    if (type === "LIMIT" && (Number(price) < 1 || Number(price) > 99)) {
      setNotice("Limit price must be between 1 and 99 cents.");
      return;
    }
    if (side === "BUY" && balance < amountNumber + lockedBalance) {
      setNotice("Insufficient demo balance (including locked order funds).");
      return;
    }
    if (side === "SELL" && positionShares + 1e-9 < previewShares) {
      setNotice("You do not have enough shares to sell that amount at this price.");
      return;
    }

    setPlacing(true);
    setNotice("");
    try {
      const idempotencyKey = `web-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const order = await marketsApi.place(slug, {
        outcomeId: selectedOutcome,
        side,
        type,
        amount: amountNumber,
        price: type === "LIMIT" ? Number(price) : undefined,
        idempotencyKey,
      });
      const filled = Number(order.filledAmount);
      setNotice(
        order.status === "FILLED"
          ? `Order filled: ${formatMoney(filled)} traded${order.fills?.length ? ` across ${order.fills.length} fill(s)` : ""}.`
          : `Order accepted: ${formatMoney(filled)} of ${formatMoney(order.amount)} filled so far.`,
      );
      await load(true);
      void refresh();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Order failed");
    } finally {
      setPlacing(false);
    }
  }

  async function handleCancel(orderId: string) {
    setNotice("");
    try {
      await marketsApi.cancel(orderId);
      setNotice("Order cancelled and any locked funds refunded.");
      await load(true);
      void refresh();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Cancel failed");
    }
  }

  if (loading && !market) {
    return (
      <div className="mx-auto max-w-[1400px] space-y-4 p-4 sm:p-6 lg:p-8">
        <div className="h-8 w-64 animate-pulse rounded bg-white/10" />
        <div className="h-64 animate-pulse rounded-2xl bg-panel" />
        <div className="h-64 animate-pulse rounded-2xl bg-panel" />
      </div>
    );
  }

  if (!market) {
    return (
      <div className="mx-auto max-w-2xl p-8">
        <Card>
          <CardContent className="space-y-3 p-6">
            <p className="text-sm text-down">{error || "Market not found."}</p>
            <Link href={`/${locale}/markets`}>
              <Button variant="secondary" size="sm">
                <ArrowLeft className="h-4 w-4" /> All markets
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const resolved = statusNotice(market);

  return (
    <div className="mx-auto max-w-[1400px] space-y-4 p-4 sm:p-6 lg:p-8">
      <Link href={`/${locale}/markets`} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> All markets
      </Link>

      <Card>
        <CardContent className="space-y-3 p-5 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">{market.category}</p>
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{market.title}</h1>
              <p className="max-w-3xl text-sm leading-relaxed text-muted">{market.description}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                  market.status === "OPEN"
                    ? "border-up/30 bg-up/10 text-up"
                    : market.status === "RESOLVED"
                      ? "border-gold/30 bg-gold/10 text-gold"
                      : "border-line bg-panel2 text-muted"
                }`}
              >
                {market.status}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <Wallet className="h-3.5 w-3.5" /> Ends {formatDateTime(market.endTime)} ({countdown(market.endTime)})
            </span>
            <span>Volume {formatMoney(market.volume)}</span>
            {market.resolvedAt && <span>Resolved {formatDateTime(market.resolvedAt)}</span>}
          </div>
          {resolved && (
            <div className="flex items-start gap-2 rounded-xl border border-gold/25 bg-gold/5 px-3 py-2.5 text-sm text-ink">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
              {resolved}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
              <CardTitle className="text-sm">Order book &amp; tape</CardTitle>
              <span className="text-xs text-muted">prices in cents</span>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2 sm:grid-cols-2">
                {market.outcomes.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => chooseOutcome(item.id)}
                    className={`rounded-xl border px-3 py-3 text-left transition-colors ${
                      selectedOutcome === item.id
                        ? "border-accent bg-accent/10"
                        : "border-line bg-panel2 hover:border-white/20"
                    }`}
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">{item.label}</span>
                    <span className="mt-1 block font-mono text-lg font-semibold text-ink">{formatPrice(item.price)}</span>
                    <span className="text-[11px] text-muted">
                      bid {priceSuffix(item.bestBid)} · ask {priceSuffix(item.bestAsk)}
                    </span>
                  </button>
                ))}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between text-[11px] uppercase tracking-wide text-muted">
                    <span>Bids</span>
                    <span>Size</span>
                  </div>
                  <div className="mt-1 space-y-1">
                    {book.bids.length === 0 && <p className="py-3 text-xs text-muted">No resting bids.</p>}
                    {book.bids.slice(0, 8).map((level, index) => (
                      <div key={`${level.price}-${index}`} className="flex items-center justify-between font-mono text-xs">
                        <span className="text-up">{priceSuffix(level.price)}</span>
                        <span className="text-muted">{formatMoney(level.amount)}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between text-[11px] uppercase tracking-wide text-muted">
                    <span>Asks</span>
                    <span>Size</span>
                  </div>
                  <div className="mt-1 space-y-1">
                    {book.asks.length === 0 && <p className="py-3 text-xs text-muted">No resting asks.</p>}
                    {book.asks.slice(0, 8).map((level, index) => (
                      <div key={`${level.price}-${index}`} className="flex items-center justify-between font-mono text-xs">
                        <span className="text-down">{priceSuffix(level.price)}</span>
                        <span className="text-muted">{formatMoney(level.amount)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between pb-2 text-[11px] uppercase tracking-wide text-muted">
                  <span>Recent trades</span>
                  <span>{market.trades.length} shown</span>
                </div>
                {market.trades.length === 0 ? (
                  <p className="py-3 text-xs text-muted">No trades yet. Place an order to create the first fill.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="text-[10px] uppercase tracking-wide text-muted">
                        <tr>
                          <th className="py-1 text-start font-medium">Time</th>
                          <th className="py-1 text-start font-medium">Outcome</th>
                          <th className="py-1 text-end font-medium">Price</th>
                          <th className="py-1 text-end font-medium">Amount</th>
                          <th className="py-1 text-end font-medium">Side</th>
                        </tr>
                      </thead>
                      <tbody>
                        {market.trades.slice(0, 20).map((trade) => (
                          <tr key={trade.id} className="border-t border-line/60">
                            <td className="py-1.5 text-muted">{formatDateTime(trade.createdAt)}</td>
                            <td className="py-1.5">{trade.outcomeLabel}</td>
                            <td className="py-1.5 text-end font-mono">{formatPrice(trade.price)}</td>
                            <td className="py-1.5 text-end font-mono">{formatMoney(trade.amount)}</td>
                            <td className={`py-1.5 text-end ${trade.side === "BUY" ? "text-up" : "text-down"}`}>
                              {trade.side === "BUY" ? <TrendingUp className="inline h-3 w-3" /> : <TrendingDown className="inline h-3 w-3" />}
                              {trade.side}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Your open orders</CardTitle>
            </CardHeader>
            <CardContent>
              {marketOrders.length === 0 ? (
                <p className="py-2 text-sm text-muted">No open orders on this market.</p>
              ) : (
                <div className="divide-y divide-line/70">
                  {marketOrders.map((order) => (
                    <div key={order.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink">
                          {order.outcomeLabel} · {order.side} · {order.type}
                        </p>
                        <p className="text-xs text-muted">
                          {order.price === null ? "Market order" : priceSuffix(order.price)} · remaining{" "}
                          {formatMoney(order.remainingAmount)} · {order.sharesFilled.toFixed(2)} shares
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-panel2 px-2 py-1 text-[11px] text-muted">{order.status}</span>
                        <Button variant="ghost" size="sm" onClick={() => void handleCancel(order.id)}>
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Your positions</CardTitle>
            </CardHeader>
            <CardContent>
              {marketPositions.length === 0 ? (
                <p className="py-2 text-sm text-muted">No positions in this market.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="text-[10px] uppercase tracking-wide text-muted">
                      <tr>
                        <th className="py-1 text-start font-medium">Outcome</th>
                        <th className="py-1 text-end font-medium">Shares</th>
                        <th className="py-1 text-end font-medium">Net cost</th>
                        <th className="py-1 text-end font-medium">Value</th>
                        <th className="py-1 text-end font-medium">Unrealized / payout</th>
                      </tr>
                    </thead>
                    <tbody>
                      {marketPositions.map((position) => (
                        <tr key={`${position.marketId}-${position.outcomeId}`} className="border-t border-line/60">
                          <td className="py-2">{position.outcomeLabel}</td>
                          <td className="py-2 text-end font-mono">{position.shares.toFixed(2)}</td>
                          <td className="py-2 text-end font-mono">{formatMoney(position.netCost)}</td>
                          <td className="py-2 text-end font-mono">{formatMoney(position.value)}</td>
                          <td className={`py-2 text-end font-mono ${position.unrealized >= 0 ? "text-up" : "text-down"}`}>
                            {position.settled ? formatMoney(position.payout) : formatMoney(position.unrealized)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Place order</CardTitle>
              <p className="text-xs text-muted">Server-matched demo order. Funds are held only while a buy rests.</p>
            </CardHeader>
            <CardContent className="space-y-4">
              {!user ? (
                <div className="space-y-3 rounded-xl border border-line bg-panel2 p-4">
                  <p className="text-sm text-ink">Log in to place demo orders.</p>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/${locale}/login`}>
                      <Button size="sm">Log in</Button>
                    </Link>
                    <Link href={`/${locale}/signup`}>
                      <Button size="sm" variant="secondary">
                        Sign up free
                      </Button>
                    </Link>
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    {(["BUY", "SELL"] as const).map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => changeSide(item)}
                        className={`rounded-xl border px-3 py-2 text-sm font-semibold ${
                          side === item
                            ? item === "BUY"
                              ? "border-up/50 bg-up/15 text-up"
                              : "border-down/50 bg-down/15 text-down"
                            : "border-line bg-panel2 text-muted hover:text-ink"
                        }`}
                      >
                        {item === "BUY" ? "Buy shares" : "Sell shares"}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {(["LIMIT", "MARKET"] as const).map((item) => (
                      <button
                        key={item}
                        type="button"
                        disabled={item === "MARKET" && side === "SELL"}
                        onClick={() => changeType(item)}
                        className={`rounded-xl border px-3 py-2 text-sm font-semibold ${
                          type === item
                            ? "border-accent bg-accent/10 text-ink"
                            : "border-line bg-panel2 text-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                        }`}
                      >
                        {item === "LIMIT" ? "Limit" : "Market"}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-[1fr_140px] gap-3">
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted">Amount (USD)</span>
                      <Input
                        type="number"
                        min={1}
                        step="0.01"
                        value={amount}
                        onChange={(event) => setAmount(event.target.value === "" ? "" : Number(event.target.value))}
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted">
                        {type === "LIMIT" ? "Price (¢)" : "Market"}
                      </span>
                      <Input
                        type="number"
                        min={1}
                        max={99}
                        disabled={type === "MARKET"}
                        value={type === "LIMIT" ? price : ""}
                        onChange={(event) => setPrice(event.target.value === "" ? "" : Number(event.target.value))}
                      />
                    </label>
                  </div>

                  <div className="rounded-xl border border-line bg-panel2 p-3 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-muted">
                        {side === "SELL" ? "Selling" : "Buying"} {outcome?.label ?? "outcome"}
                      </span>
                      <span className="font-mono font-semibold text-ink">{previewShares.toFixed(2)} shares</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs text-muted">
                      <span>{side === "SELL" ? "Proceeds at limit" : "Cost / estimated payoff"}</span>
                      <span className="font-mono text-ink">{formatMoney(side === "SELL" ? amountNumber : previewPayout)}</span>
                    </div>
                  </div>

                  <Button className="w-full" onClick={() => void handlePlace()} disabled={placing || market.status !== "OPEN"}>
                    {placing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Placing…
                      </>
                    ) : (
                      <>
                        Place {side === "BUY" ? "buy" : "sell"} order <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </Button>

                  {market.status !== "OPEN" && (
                    <p className="text-xs text-muted">This market is {market.status.toLowerCase()}; orders are disabled.</p>
                  )}
                </>
              )}

              {notice && (
                <div
                  className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm ${
                    notice.startsWith("Order") || notice.startsWith("Order cancelled")
                      ? "border-up/25 bg-up/5 text-ink"
                      : "border-down/25 bg-down/5 text-ink"
                  }`}
                >
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  {notice}
                </div>
              )}

              <div className="flex items-center justify-between border-t border-line/70 pt-3 text-xs text-muted">
                <span>Demo balance</span>
                <span className="font-mono text-ink">{formatMoney(balance)}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-2 p-4 text-xs leading-relaxed text-muted">
              <p className="flex items-center gap-1.5 font-semibold text-ink">
                <ShieldCheck className="h-4 w-4 text-primary" /> How settlement works
              </p>
              <p>
                Winning shares redeem at $1.00 each; losing shares are worth nothing. Limit orders rest in the book and
                match price-time priority; market orders sweep available liquidity. All prices and balances are simulated.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 pt-2 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Auto-refresh every 6 seconds
        </span>
        <Button variant="ghost" size="sm" onClick={() => void load()}>
          Refresh now
        </Button>
      </div>
    </div>
  );
}