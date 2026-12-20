"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, Clock, RefreshCw, Search, TrendingUp, Wallet } from "lucide-react";
import { marketsApi } from "@/lib/api";
import { Art } from "@/components/ui/art";
import { useAuth } from "@/lib/auth";
import type { Market, MarketCategory } from "@/lib/types";
import { countdown, formatDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const categories: ("ALL" | MarketCategory)[] = ["ALL", "CRYPTO", "FOREX", "COMMODITY", "STOCK", "INDEX", "SPORTS", "OTHER"];

function formatPrice(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "—";
  return `$${(cents / 100).toFixed(2)}`;
}

function statusLabel(status: Market["status"], resolvedOutcomeId: string | null, outcomes: Market["outcomes"]): string {
  if (status === "RESOLVED") {
    const winning = outcomes.find((outcome) => outcome.id === resolvedOutcomeId);
    return `Resolved · ${winning?.label ?? "outcome"}`;
  }
  if (status === "CANCELLED") return "Cancelled";
  if (status === "CLOSED") return "Closed";
  return "Open";
}

function MarketCard({ market, locale }: { market: Market; locale: string }) {
  return (
    <Link
      href={`/${locale}/markets/${market.slug}`}
      className="group flex flex-col rounded-2xl border border-line bg-panel p-5 transition-colors hover:border-accent/40 hover:bg-panel2"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">{market.category}</p>
          <h2 className="mt-1 line-clamp-2 text-base font-semibold leading-snug text-ink">{market.title}</h2>
        </div>
        <span
          className={`shrink-0 rounded-full border px-2 py-1 text-[10px] font-semibold uppercase tracking-wide ${
            market.status === "OPEN"
              ? "border-up/30 bg-up/10 text-up"
              : market.status === "RESOLVED"
                ? "border-gold/30 bg-gold/10 text-gold"
                : "border-line bg-panel2 text-muted"
          }`}
        >
          {statusLabel(market.status, market.resolvedOutcomeId, market.outcomes)}
        </span>
      </div>

      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{market.description}</p>

      <div className="mt-4 grid grid-cols-2 gap-2">
        {market.outcomes.map((outcome) => (
          <div key={outcome.id} className="rounded-xl border border-line bg-panel2 px-3 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">{outcome.label}</p>
            <p className="font-mono text-sm font-semibold text-ink">{formatPrice(outcome.price)}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5" />
          {market.status === "OPEN" ? countdown(market.endTime) : formatDateTime(market.endTime)}
        </span>
        <span>Volume ${Number(market.volume).toFixed(0)}</span>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-line/70 pt-3 text-sm">
        <span className="font-medium text-primary">Trade market</span>
        <ArrowRight className="h-4 w-4 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
      </div>
    </Link>
  );
}

export function MarketsMarketList() {
  const params = useParams<{ lng: string }>();
  const locale = params?.lng ?? "en";
  const { user } = useAuth();
  const [markets, setMarkets] = useState<Market[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"ALL" | MarketCategory>("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await marketsApi.list({ limit: 100 });
      setMarkets(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load markets");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return markets.filter((market) => {
      const matchesCategory = category === "ALL" || market.category === category;
      const matchesQuery =
        !search ||
        market.title.toLowerCase().includes(search) ||
        market.slug.toLowerCase().includes(search) ||
        market.description?.toLowerCase().includes(search);
      return matchesCategory && matchesQuery;
    });
  }, [markets, query, category]);

  const demoWallet = user?.wallets?.find((wallet) => wallet.accountType === "DEMO") ?? user?.wallets?.[0];
  const balance = demoWallet?.balance;

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">Prediction markets</p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Trade the outcome, not the price.</h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted">
            Binary markets with a central order book, server-side matching and explicit settlement. Demo funds only — real
            money is disabled.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-line bg-panel2 px-3 py-2">
            <Wallet className="h-4 w-4 text-muted" />
            <span className="text-xs text-muted">Demo balance</span>
            <span className="font-mono text-sm font-semibold text-ink">${Number(balance ?? 0).toFixed(2)}</span>
          </div>
          <Link href={`/${locale}/terminal`}>
            <Button variant="secondary">
              <TrendingUp className="h-4 w-4" />
              Open UP/DOWN terminal
            </Button>
          </Link>
          <Button variant="ghost" onClick={() => void load()} aria-label="Refresh markets">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      <div className="relative h-[220px] overflow-hidden rounded-3xl border border-line sm:h-[280px]">
        <Art src="market-illustration.svg" alt="" decorative className="h-full w-full object-cover animate-float-slow" eager />
        <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full border border-line bg-bg/85 px-3 py-1.5 text-[11px] font-medium text-ink backdrop-blur">
          <span className="h-1.5 w-1.5 rounded-full bg-up" /> Live demo markets
        </div>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search markets by name or keyword"
              className="pl-9"
            />
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {categories.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                  category === item
                    ? "border-accent bg-accent/15 text-ink"
                    : "border-line bg-panel2 text-muted hover:text-ink"
                }`}
              >
                {item === "ALL" ? "All" : item.charAt(0) + item.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {loading && markets.length === 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <Card key={index}>
              <CardContent className="space-y-3 p-5">
                <div className="h-3 w-24 animate-pulse rounded bg-white/10" />
                <div className="h-4 w-3/4 animate-pulse rounded bg-white/10" />
                <div className="h-16 animate-pulse rounded-xl bg-white/5" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : error ? (
        <Card>
          <CardContent className="flex flex-col items-start gap-3 p-6">
            <p className="text-sm text-down">{error}</p>
            <Button variant="secondary" size="sm" onClick={() => void load()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-sm text-muted">
            No markets match that search.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((market) => (
            <MarketCard key={market.id} market={market} locale={locale} />
          ))}
        </div>
      )}

      <p className="text-center text-xs text-muted">
        Simulation mode: prices are matched by the server, orders are filled at maker prices, and settlement credits winning
        shares at $1.00 per share. Losses are real to your demo balance.
      </p>
    </div>
  );
}