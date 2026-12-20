"use client";

import Link from "next/link";
import { useRouter, useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Download,
  LockKeyhole,
  Loader2,
  Radio,
  RotateCcw,
  Search,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { apiFetch, assetsApi, authApi } from "@/lib/api";
import type { Asset, Trade, User } from "@/lib/types";
import { countdown, formatDateTime, formatMoney, formatPayout } from "@/lib/format";
import { PriceChart, type Candle } from "@/components/terminal/price-chart";
import { Art } from "@/components/ui/art";
import { CountUp } from "@/components/ui/motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

const categories = ["ALL", "FOREX", "CRYPTO", "COMMODITY", "STOCK", "INDEX"] as const;

export function Terminal() {
  const router = useRouter();
  const params = useParams<{ lng: string }>();
  const locale = params?.lng ?? "en";

  const [user, setUser] = useState<User | null>(null);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [assetId, setAssetId] = useState<string>("");
  const [symbol, setSymbol] = useState("EUR/USD");
  const [chartInterval, setChartInterval] = useState(60);
  const [candles, setCandles] = useState<Candle[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [stake, setStake] = useState(10);
  const [expiry, setExpiry] = useState(30);
  const [direction, setDirection] = useState<"UP" | "DOWN">("UP");
  const [placing, setPlacing] = useState(false);
  const [activeTrade, setActiveTrade] = useState<Trade | null>(null);
  const [result, setResult] = useState<Trade | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [showAssets, setShowAssets] = useState(false);
  const [assetQuery, setAssetQuery] = useState("");
  const [assetCategory, setAssetCategory] = useState<string>("ALL");

  const asset = useMemo(() => assets.find((item) => item.id === assetId) ?? assets.find((item) => item.symbol === symbol), [assets, assetId, symbol]);

  const loadUser = useCallback(async () => {
    try {
      setUser(await authApi.me());
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAssets = useCallback(async () => {
    try {
      const list = await assetsApi.list();
      setAssets(list);
      const preferred = list.find((item) => item.symbol === "EUR/USD") ?? list[0];
      if (preferred) {
        setAssetId(preferred.id);
        setSymbol(preferred.symbol);
        setExpiry(preferred.expiryOptions?.[0] ?? 30);
      }
    } catch {
      setAssets([]);
    }
  }, []);

  const loadTrades = useCallback(async () => {
    try {
      const [list, me] = await Promise.all([authApi.trades(40), authApi.me()]);
      setTrades(list);
      setUser(me);
      if (activeTrade) {
        const current = list.find((trade) => trade.id === activeTrade.id);
        if (current && current.status === "SETTLED") {
          setActiveTrade(current);
          setResult(current);
        }
      }
    } catch {
      // keep the last state
    }
  }, [activeTrade]);

  const loadMarket = useCallback(async () => {
    if (!asset) return;
    try {
      const data = await apiFetch<Candle[]>(
        `/trading/market/${encodeURIComponent(asset.symbol)}/candles?interval=${chartInterval}&limit=240`,
      );
      setCandles(data);
    } catch {
      setCandles([]);
    }
  }, [asset, chartInterval]);

  useEffect(() => {
    void loadAssets();
    void loadUser();
  }, [loadAssets, loadUser]);

  useEffect(() => {
    void loadMarket();
  }, [loadMarket]);

  const [hardMode, setHardMode] = useState(false);

    useEffect(() => {
      let cancelled = false;
      apiFetch<{ harshMode: boolean; lossRate: number }>("/trades/config")
        .then((data) => {
          if (!cancelled) setHardMode(data.harshMode);
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }, []);

    useEffect(() => {
      const timer = setInterval(() => {
      void loadTrades();
      void loadMarket();
    }, 3000);
    return () => clearInterval(timer);
  }, [loadTrades, loadMarket]);

  const demoWallet = user?.wallets.find((wallet) => wallet.accountType === "DEMO");
  const liveWallet = user?.wallets.find((wallet) => wallet.accountType === "LIVE");
  const payout = asset ? Number(asset.payoutRate) : 0;
  const projected = stake * payout;
  const activeCountdown = activeTrade ? countdown(activeTrade.expiryAt) : null;
  const selectedExpiryCountdown = `${String(Math.floor(expiry / 60)).padStart(2, "0")}:${String(expiry % 60).padStart(2, "0")}`;
  const filteredAssets = assets.filter((item) => {
    const matchesCategory = assetCategory === "ALL" || item.category === assetCategory;
    const query = assetQuery.trim().toLowerCase();
    const matchesQuery = !query || item.symbol.toLowerCase().includes(query) || item.name.toLowerCase().includes(query);
    return matchesCategory && matchesQuery;
  });

  async function place(nextDirection: "UP" | "DOWN") {
    if (!asset || placing) return;
    if (user?.settings.confirmations && !user?.settings.oneClickTrade) {
      const ok = window.confirm(
        `Place a ${nextDirection} trade\nStake: ${formatMoney(stake)}\nPayout: ${formatPayout(payout)}\nExpiry: ${expiry}s`,
      );
      if (!ok) return;
    }
    setPlacing(true);
    setError("");
    try {
      const trade = await apiFetch<Trade>("/trades", {
        method: "POST",
        body: JSON.stringify({
          assetId: asset.id,
          direction: nextDirection,
          stake,
          expirySeconds: expiry,
          accountType: "DEMO",
          idempotencyKey: `web-${crypto.randomUUID()}`,
        }),
      });
      setActiveTrade(trade);
      setResult(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not place the trade.");
    } finally {
      setPlacing(false);
    }
  }

  function adjustStake(value: number) {
    if (!asset) return;
    const next = Math.max(Number(asset.minStake), Math.min(Number(asset.maxStake), value));
    setStake(Number(next.toFixed(2)));
  }

  async function toggleSetting(key: "confirmations" | "oneClickTrade", value: boolean) {
    if (!user) return;
    const next = { ...user.settings, [key]: value };
    setUser({ ...user, settings: next });
    try {
      await authApi.updateSettings({ [key]: value });
      const me = await authApi.me();
      setUser(me);
    } catch {
      setUser({ ...user, settings: { ...user.settings, [key]: !value } });
    }
  }

  function exportCsv() {
    const header = "id,asset,direction,stake,payout_rate,outcome,status,entry_price,expiry_at,settlement_price,payout";
    const rows = trades.map((trade) =>
      [trade.id, trade.asset.symbol, trade.direction, trade.stake, trade.payoutRate, trade.outcome, trade.status, trade.entryPrice, trade.expiryAt, trade.settlementPrice ?? "", trade.payout].join(","),
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "kestrel-trades.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg">
        <div className="flex items-center gap-2 text-sm text-muted">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading your terminal…
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg px-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
                      <CardTitle>Log in to trade</CardTitle>
                      <p className="text-sm text-muted">Your demo wallet and open trades are waiting.</p>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <div className="mx-auto h-32 w-56 overflow-hidden rounded-2xl">
                        <Art src="terminal-illustration.svg" alt="" decorative className="h-full w-full object-cover animate-float-slow" eager />
                      </div>
                      <Link href={`/${locale}/login`}>
                        <Button className="w-full">Log in</Button>
                      </Link>
                      <Link href={`/${locale}/signup`}>
                        <Button variant="secondary" className="w-full">Create a free demo account</Button>
                      </Link>
                      <p className="pt-2 text-center text-[11px] leading-relaxed text-muted">
                        <LockKeyhole className="mr-1 inline h-3.5 w-3.5" /> Simulation mode: virtual funds, simulated prices.
                      </p>
                    </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg text-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-panel/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1600px] items-center gap-3 px-3 py-2.5">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent text-sm font-bold text-white">K</span>
            <span className="hidden text-sm font-semibold tracking-tight sm:inline">Kestrel Markets</span>
          </div>
          <Badge variant="green" className="hidden sm:inline-flex">Simulation</Badge>
          <div className="ml-auto flex items-center gap-2">
            <div className="rounded-xl border border-line bg-bg2/60 px-3 py-1.5 text-right">
                          <p className="text-[10px] uppercase tracking-wide text-muted">Demo balance</p>
                          <p className="tabular text-sm font-semibold text-ink">
                            <CountUp value={Number(demoWallet?.balance ?? 0)} format={(n) => formatMoney(n)} />
                          </p>
                        </div>
                        <Link href="/en/account">
                          <Button size="sm" variant="secondary">Demo account</Button>
                        </Link>
                        <Button
              variant="ghost"
              size="sm"
              onClick={() => void authApi.logout().then(() => router.push(`/${locale}`))}
            >
              Log out
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1600px] p-3">
        {error && (
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-down/25 bg-down/5 px-3 py-2 text-xs text-down">
                    <span>{error}</span>
                    <button type="button" onClick={() => setError("")} className="font-medium underline">Dismiss</button>
                  </div>
                )}

                {hardMode && (
                  <div className="mb-3 rounded-xl border border-gold/30 bg-gold/10 px-3 py-2 text-xs text-ink">
                    <span className="font-semibold">Demo hard mode on.</span> ~70% of trades settle as losses (policy-driven,
                    not market-derived).{""}
                  </div>
                )}

        <div className="grid gap-3 lg:grid-cols-[240px_minmax(0,1fr)_360px]">
          <aside className="hidden lg:block">
            <Card className="flex max-h-[calc(100vh-10rem)] flex-col">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Markets</CardTitle>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                  <Input
                    value={assetQuery}
                    onChange={(event) => setAssetQuery(event.target.value)}
                    placeholder="Search assets"
                    className="h-8 pl-8 text-xs"
                  />
                </div>
                <select
                  value={assetCategory}
                  onChange={(event) => setAssetCategory(event.target.value)}
                  className="mt-2 h-8 rounded-lg border border-line bg-bg2 px-2 text-xs text-ink"
                  aria-label="Filter by category"
                >
                  {categories.map((category) => (
                    <option key={category} value={category}>{category === "ALL" ? "All categories" : category[0] + category.slice(1).toLowerCase()}</option>
                  ))}
                </select>
              </CardHeader>
              <CardContent className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">
                {filteredAssets.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setAssetId(item.id);
                      setSymbol(item.symbol);
                      setExpiry(item.expiryOptions?.[0] ?? 30);
                      setShowAssets(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2 py-2 text-left transition-colors ${
                      item.id === asset?.id ? "bg-accent/15" : "hover:bg-white/5"
                    }`}
                  >
                    <span>
                      <span className="block text-xs font-semibold">{item.symbol}</span>
                      <span className="block text-[10px] text-muted">{item.name}</span>
                    </span>
                    <span className="text-right">
                      <span className="block text-xs font-medium text-up">{formatPayout(item.payoutRate)}</span>
                      {item.isOtc && <span className="block text-[9px] text-gold">OTC</span>}
                    </span>
                  </button>
                ))}
                {filteredAssets.length === 0 && <p className="px-2 py-4 text-center text-xs text-muted">No assets found.</p>}
              </CardContent>
            </Card>
          </aside>

          <section className="min-w-0">
            <Card className="overflow-hidden">
              <CardHeader className="flex flex-row items-start justify-between gap-3 pb-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      className="flex items-center gap-1 text-sm font-semibold"
                      onClick={() => setShowAssets(true)}
                    >
                      {asset?.symbol ?? symbol} <ChevronDown className="h-3.5 w-3.5 text-muted" />
                    </button>
                    {asset?.isOtc && <Badge variant="gold">OTC</Badge>}
                    <Badge variant="default">{asset?.category}</Badge>
                  </div>
                  <p className="mt-1 truncate text-[11px] text-muted">{asset?.name}</p>
                </div>
                <div className="text-right">
                  <p className="tabular text-lg font-semibold">
                    {candles.at(-1)?.close?.toFixed(asset?.decimals ?? 2) ?? "—"}
                  </p>
                  <p className="text-[10px] text-muted">Live simulated price</p>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="relative h-64 sm:h-80">
                  <PriceChart
                    candles={candles}
                    livePrice={candles.at(-1)?.close}
                    expiryAt={activeTrade?.expiryAt ?? null}
                    expiryLabel={activeCountdown ? `EXPIRY ${activeCountdown}` : undefined}
                  />
                  {!asset && <div className="absolute inset-0 grid place-items-center text-sm text-muted">Loading market data…</div>}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 border-t border-line px-3 py-2">
                  {[5, 60, 300, 900, 3600].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setChartInterval(value)}
                      className={`rounded-lg border px-2 py-1 text-[11px] font-medium ${
                        chartInterval === value ? "border-accent bg-accent/15 text-ink" : "border-line bg-bg2 text-muted hover:text-ink"
                      }`}
                    >
                      {value >= 3600 ? "1h" : value >= 60 ? `${value / 60}m` : `${value}s`}
                    </button>
                  ))}
                  <span className="ml-auto flex items-center gap-1.5 text-[10px] text-muted">
                    <Radio className="h-3 w-3 text-up" /> Simulated feed · server-settlement
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card className="mt-3">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">Open trades</CardTitle>
                  <Badge>{trades.filter((trade) => trade.status === "OPEN").length} open</Badge>
                </div>
              </CardHeader>
              <CardContent>
                {trades.filter((trade) => trade.status === "OPEN").length === 0 ? (
                  <p className="text-xs text-muted">No open trades. Place an Up/Down trade to see a live countdown here.</p>
                ) : (
                  <div className="space-y-2">
                    {trades.filter((trade) => trade.status === "OPEN").slice(0, 5).map((trade) => (
                      <div key={trade.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-bg2/40 px-3 py-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold">{trade.asset.symbol}</span>
                          <Badge variant={trade.direction === "UP" ? "green" : "red"}>{trade.direction === "UP" ? "Up" : "Down"}</Badge>
                          <span className="tabular text-xs text-muted">{formatMoney(Number(trade.stake))}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="tabular text-xs text-gold">{countdown(trade.expiryAt)}</span>
                          <button type="button" onClick={() => setActiveTrade(trade)} className="text-[11px] text-accent hover:underline">Details</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </section>

          <aside>
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">Trade panel</CardTitle>
                  <Badge variant="blue">Demo</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="rounded-xl border border-line bg-bg2/40 p-3">
                  <div className="flex items-end justify-between">
                    <div>
                      <p className="text-[10px] uppercase tracking-wide text-muted">Payout</p>
                      <p className="tabular text-lg font-semibold text-up">{formatPayout(payout)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] uppercase tracking-wide text-muted">Projected profit</p>
                      <p className="tabular text-sm font-semibold text-up">+{formatMoney(projected)}</p>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
                    <span>Min {formatMoney(asset?.minStake)} · Max {formatMoney(asset?.maxStake)}</span>
                    <span>{expiry}s expiry</span>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-medium text-muted" htmlFor="stake">Stake (USD)</label>
                  <div className="mt-1 flex items-center gap-1.5">
                    <Button variant="secondary" size="sm" onClick={() => adjustStake(stake - 1)}>−</Button>
                    <Input
                      id="stake"
                      type="number"
                      min={asset?.minStake ?? 1}
                      max={asset?.maxStake ?? 5000}
                      step="0.01"
                      value={stake}
                      onChange={(event) => setStake(Number(event.target.value))}
                      className="h-10 text-center tabular text-sm"
                    />
                    <Button variant="secondary" size="sm" onClick={() => adjustStake(stake + 1)}>+</Button>
                  </div>
                  <div className="mt-1.5 grid grid-cols-4 gap-1">
                    <Button variant="secondary" size="sm" onClick={() => adjustStake(stake / 2)}>Half</Button>
                    <Button variant="secondary" size="sm" onClick={() => adjustStake(stake * 2)}>Double</Button>
                    <Button variant="secondary" size="sm" onClick={() => adjustStake(Number(asset?.minStake ?? 1))}>Min</Button>
                    <Button variant="secondary" size="sm" onClick={() => adjustStake(Number(asset?.maxStake ?? 5000))}>Max</Button>
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-medium text-muted">Expiry</p>
                  <div className="mt-1 grid grid-cols-4 gap-1">
                    {(asset?.expiryOptions ?? [30]).map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setExpiry(option)}
                        className={`rounded-lg border px-1 py-1.5 text-[11px] font-medium ${
                          expiry === option ? "border-accent bg-accent/15 text-ink" : "border-line bg-bg2 text-muted hover:text-ink"
                        }`}
                      >
                        {option >= 3600 ? `${option / 3600}h` : option >= 60 ? `${option / 60}m` : `${option}s`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => place("UP")}
                    disabled={placing}
                    className="flex h-20 flex-col items-center justify-center gap-1 rounded-2xl border border-up/30 bg-up/15 text-up transition-colors hover:bg-up/25 disabled:opacity-50"
                  >
                    <ArrowUp className="h-6 w-6" />
                    <span className="text-sm font-semibold">UP</span>
                    <span className="text-[11px]">+{formatPayout(payout)}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => place("DOWN")}
                    disabled={placing}
                    className="flex h-20 flex-col items-center justify-center gap-1 rounded-2xl border border-down/30 bg-down/15 text-down transition-colors hover:bg-down/25 disabled:opacity-50"
                  >
                    <ArrowDown className="h-6 w-6" />
                    <span className="text-sm font-semibold">DOWN</span>
                    <span className="text-[11px]">+{formatPayout(payout)}</span>
                  </button>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-line bg-bg2/30 px-3 py-2 text-[11px] text-muted">
                  <span>{placing ? <><Loader2 className="inline h-3 w-3 animate-spin" /> Placing…</> : activeCountdown ? `Active trade expires in ${activeCountdown}` : selectedExpiryCountdown}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTrade(null);
                      setResult(null);
                    }}
                    className="font-medium text-accent hover:underline"
                  >
                    Clear
                  </button>
                </div>

                <div className="space-y-1.5 rounded-xl border border-line bg-bg2/30 p-2.5">
                  <Switch label="Confirm every trade" description="Ask before submitting." checked={Boolean(user.settings.confirmations)} onChange={(value) => void toggleSetting("confirmations", value)} />
                  <Switch label="One-click trading" description="Skip the confirmation dialog." checked={Boolean(user.settings.oneClickTrade)} onChange={(value) => void toggleSetting("oneClickTrade", value)} />
                </div>

                <p className="flex items-start gap-1.5 text-[10px] leading-relaxed text-muted">
                  <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-up" />
                  Entry price and expiry are locked by the server at placement. Live P/L is for display; the settlement price is persisted and audited.
                </p>
              </CardContent>
            </Card>

            <Card className="mt-3">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Account status</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-[11px] text-muted">
                              <div className="flex items-center justify-between"><span>Demo account</span><span className="text-up">Active</span></div>
                              <div className="flex items-center justify-between"><span>Demo balance</span><span className="tabular text-ink"><CountUp value={Number(demoWallet?.balance ?? 0)} format={(n) => formatMoney(n)} /></span></div>
                              <div className="flex items-center justify-between"><span>Live account</span><span className="text-gold">Disabled</span></div>
                              <Link href="/en/account" className="block pt-1 font-medium text-accent hover:underline">Open demo account</Link>
                            </CardContent>
            </Card>
          </aside>
        </div>

        <Card className="mt-3">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div>
              <CardTitle className="text-sm">Trade history</CardTitle>
              <p className="text-[11px] text-muted">Demo trades. Settlement is performed by the server after expiry.</p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={exportCsv}><Download className="h-3.5 w-3.5" /> CSV</Button>
              <Button variant="ghost" size="sm" onClick={() => void loadTrades()}>Refresh</Button>
            </div>
          </CardHeader>
          <CardContent>
            {trades.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-line p-6 text-center">
                            <Art src="empty-trades.svg" alt="" decorative className="mx-auto h-32 w-auto max-w-[280px] animate-float" eager />
                            <p className="mt-3 text-sm font-medium text-ink">No trades yet</p>
                            <p className="mt-1 text-xs text-muted">Place a $10 UP trade with a 30-second expiry to see the full lifecycle here.</p>
                          </div>
                        ) : (
                          <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-sm">
                  <thead className="text-[10px] uppercase tracking-wide text-muted">
                    <tr>
                      <th className="pb-2 font-medium">Asset</th>
                      <th className="pb-2 font-medium">Dir</th>
                      <th className="pb-2 font-medium">Stake</th>
                      <th className="pb-2 font-medium">Payout</th>
                      <th className="pb-2 font-medium">Entry</th>
                      <th className="pb-2 font-medium">Expires</th>
                      <th className="pb-2 font-medium">Settlement</th>
                      <th className="pb-2 font-medium">Outcome</th>
                                            <th className="pb-2 font-medium">Policy</th>
                                            <th className="pb-2 font-medium">Payout received</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {trades.map((trade) => (
                      <tr key={trade.id}>
                        <td className="py-2 font-medium text-ink">{trade.asset.symbol}</td>
                        <td className={`py-2 font-medium ${trade.direction === "UP" ? "text-up" : "text-down"}`}>{trade.direction === "UP" ? "Up" : "Down"}</td>
                        <td className="tabular py-2 text-muted">{formatMoney(Number(trade.stake))}</td>
                        <td className="tabular py-2 text-muted">{formatPayout(trade.payoutRate)}</td>
                        <td className="tabular py-2 text-muted">{Number(trade.entryPrice).toFixed(5)}</td>
                        <td className="py-2 text-muted">{countdown(trade.expiryAt)} left / {formatDateTime(trade.expiryAt)}</td>
                        <td className="tabular py-2 text-muted">{trade.settlementPrice ? Number(trade.settlementPrice).toFixed(5) : "—"}</td>
                        <td className="py-2">
                                                  <Badge variant={trade.outcome === "WIN" ? "green" : trade.outcome === "LOSS" ? "red" : trade.outcome === "TIE" ? "gold" : "default"}>
                                                    {trade.outcome}
                                                  </Badge>
                                                </td>
                                                <td className="py-2 text-[11px] text-muted">
                                                  {trade.policy === "DEMO_HARSH" ? "demo hard" : "market"}
                                                </td>
                        <td className={`tabular py-2 font-medium ${Number(trade.payout) > 0 ? "text-up" : "text-muted"}`}>
                          {trade.payout ? formatMoney(Number(trade.payout)) : "—"}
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

      {showAssets && (
        <div className="fixed inset-0 z-50 bg-bg/80 p-4 backdrop-blur-sm lg:hidden" role="dialog" aria-label="Asset selector">
          <div className="mx-auto mt-20 max-w-md rounded-2xl border border-line bg-panel p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">Select asset</p>
              <Button variant="ghost" size="sm" onClick={() => setShowAssets(false)}>Close</Button>
            </div>
            <Input value={assetQuery} onChange={(event) => setAssetQuery(event.target.value)} placeholder="Search assets" className="mt-3" />
            <div className="mt-2 flex flex-wrap gap-1">
              {categories.map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => setAssetCategory(category)}
                  className={`rounded-lg border px-2 py-1 text-[11px] ${
                    assetCategory === category ? "border-accent bg-accent/15 text-ink" : "border-line bg-bg2 text-muted"
                  }`}
                >
                  {category === "ALL" ? "All" : category[0] + category.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
            <div className="mt-3 max-h-[50vh] space-y-1 overflow-y-auto">
              {filteredAssets.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setAssetId(item.id);
                    setSymbol(item.symbol);
                    setExpiry(item.expiryOptions?.[0] ?? 30);
                    setShowAssets(false);
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left hover:bg-white/5"
                >
                  <span className="text-xs font-semibold">{item.symbol}</span>
                  <span className="text-xs text-up">{formatPayout(item.payoutRate)}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {result && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-bg/80 p-4 backdrop-blur-sm" role="dialog" aria-label="Trade result">
          <div className={`animate-pop w-full max-w-sm rounded-2xl border p-6 text-center ${result.outcome === "WIN" ? "border-up/30 bg-up/5" : result.outcome === "LOSS" ? "border-down/30 bg-down/5" : "border-gold/30 bg-gold/5"}`}>
                      <span className={`mx-auto grid h-12 w-12 place-items-center rounded-full ${result.outcome === "WIN" ? "bg-up/15 text-up" : result.outcome === "LOSS" ? "bg-down/15 text-down" : "bg-gold/15 text-gold"}`}>
              {result.outcome === "WIN" ? <Zap className="h-6 w-6" /> : result.outcome === "LOSS" ? <ArrowDown className="h-6 w-6" /> : <RotateCcw className="h-6 w-6" />}
            </span>
            <p className="mt-4 text-[10px] uppercase tracking-[0.2em] text-muted">Trade settled</p>
            <h2 className="mt-1 text-2xl font-semibold text-ink">
              {result.outcome === "WIN" ? "You won" : result.outcome === "LOSS" ? "You lost" : "Stake refunded"}
            </h2>
            <p className="mt-1 text-xs text-muted">{result.asset.symbol} · {result.direction === "UP" ? "Up" : "Down"} · {formatMoney(Number(result.stake))} stake</p>
            <div className="mt-4 rounded-xl border border-line bg-bg2/40 p-3 text-sm">
              <div className="flex items-center justify-between"><span className="text-muted">Settlement price</span><span className="tabular font-medium text-ink">{result.settlementPrice ? Number(result.settlementPrice).toFixed(5) : "—"}</span></div>
              <div className="mt-1 flex items-center justify-between"><span className="text-muted">Payout received</span><span className="tabular font-semibold text-up">{result.payout ? formatMoney(Number(result.payout)) : "$0.00"}</span></div>
              <div className="mt-1 flex items-center justify-between"><span className="text-muted">Demo balance</span><span className="tabular font-semibold text-ink">{formatMoney(demoWallet?.balance ?? 0)}</span></div>
            </div>
            <div className="mt-4 flex gap-2">
              <Button className="flex-1" onClick={() => setResult(null)}>Trade again</Button>
              <Link className="flex-1" href={`/${locale}/account`} onClick={() => setResult(null)}>
                <Button variant="secondary" className="w-full">History</Button>
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}