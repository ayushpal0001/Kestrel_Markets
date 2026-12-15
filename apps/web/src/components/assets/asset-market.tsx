"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Loader2, Radio } from "lucide-react";
import Link from "next/link";
import { assetsApi } from "@/lib/api";
import type { Asset } from "@/lib/types";
import { formatPayout } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const categories = ["ALL", "FOREX", "CRYPTO", "COMMODITY", "STOCK", "INDEX"] as const;

export function AssetMarket() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [category, setCategory] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [otc, setOtc] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    assetsApi
      .list({ category: category === "ALL" ? undefined : category, query: query || undefined, otc })
      .then((data) => {
        if (active) setAssets(data);
      })
      .catch(() => {
        if (active) setError("Could not load the asset catalogue.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [category, query, otc]);

  const visible = useMemo(() => assets.filter((asset) => !otc || asset.isOtc), [assets, otc]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-panel p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search symbol or name (e.g. BTC, EUR, gold)"
            className="h-11 w-full rounded-xl border border-line bg-panel2 px-3 text-sm text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
            aria-label="Search assets"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              className={`rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                category === item ? "border-accent bg-accent/15 text-ink" : "border-line bg-panel2 text-muted hover:text-ink"
              }`}
            >
              {item === "ALL" ? "All" : item === "COMMODITY" ? "Commodities" : item[0] + item.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setOtc((value) => !value)}
          className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
            otc ? "border-gold bg-gold/10 text-gold" : "border-line bg-panel2 text-muted hover:text-ink"
          }`}
        >
          <Radio className="h-3.5 w-3.5" /> OTC only
        </button>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Card key={index}>
              <CardContent className="space-y-3">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-32" />
                <Skeleton className="h-8 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-down/25 bg-down/5 p-6 text-sm text-down">{error}</div>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line p-10 text-center">
          <p className="text-sm font-medium text-ink">No assets match this filter</p>
          <p className="mt-1 text-xs text-muted">Try a different search or clear the OTC filter.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((asset) => (
            <Card key={asset.id} className="flex flex-col">
              <CardHeader className="flex-row items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-ink">{asset.symbol}</p>
                    {asset.isOtc && <Badge variant="gold">OTC</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-muted">{asset.name}</p>
                </div>
                <Badge>{asset.category}</Badge>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col justify-between gap-4">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg bg-bg/50 p-2">
                    <p className="text-[10px] uppercase tracking-wide text-muted">Payout</p>
                    <p className="tabular mt-0.5 font-semibold text-up">{formatPayout(asset.payoutRate)}</p>
                  </div>
                  <div className="rounded-lg bg-bg/50 p-2">
                    <p className="text-[10px] uppercase tracking-wide text-muted">Stake</p>
                    <p className="tabular mt-0.5 font-medium text-ink">${Number(asset.minStake).toFixed(0)}–${Number(asset.maxStake).toLocaleString()}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[11px] text-muted">Server-set settlement · simulated feed</p>
                  <Button variant="ghost" size="sm" disabled>
                    Terminal soon <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <p className="text-[11px] text-muted">Showing {visible.length} of {assets.length} simulated assets. Payouts and limits are configuration values, not guarantees.</p>
    </div>
  );
}