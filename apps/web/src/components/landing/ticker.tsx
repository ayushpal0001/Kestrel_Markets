"use client";

import { useEffect, useState } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

type Quote = {
  symbol: string;
  name: string;
  price: number;
  previous: number;
  payout: number;
};

const seed: Quote[] = [
  { symbol: "EUR/USD", name: "Euro / Dollar", price: 1.0842, previous: 1.0831, payout: 0.78 },
  { symbol: "BTC/USD", name: "Bitcoin / Dollar", price: 67420, previous: 66980, payout: 0.82 },
  { symbol: "GOLD/USD", name: "Gold / Dollar", price: 2388.4, previous: 2381.2, payout: 0.8 },
  { symbol: "US500", name: "US 500 Index", price: 5231.5, previous: 5220.1, payout: 0.8 },
  { symbol: "AAPL", name: "Apple Inc.", price: 214.56, previous: 213.9, payout: 0.79 },
  { symbol: "ETH/USD", name: "Ethereum / Dollar", price: 3284.1, previous: 3301.7, payout: 0.8 },
  { symbol: "XRP/USD", name: "XRP / Dollar", price: 0.5284, previous: 0.5261, payout: 0.77 },
  { symbol: "WTI OIL/USD", name: "WTI Crude Oil", price: 74.12, previous: 73.6, payout: 0.77 },
];

function formatPrice(symbol: string, price: number) {
  if (symbol.includes("JPY") || symbol === "US500" || symbol === "US100" || symbol === "US30") return price.toFixed(2);
  if (price > 1000) return price.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (price > 100) return price.toFixed(2);
  if (price > 1) return price.toFixed(4);
  return price.toFixed(6);
}

export function Ticker() {
  const [quotes, setQuotes] = useState(seed);

  useEffect(() => {
    const interval = setInterval(() => {
      setQuotes((current) =>
        current.map((quote) => {
          const drift = (Math.random() - 0.5) * Math.max(0.0004, quote.price * 0.0006);
          const price = Math.max(quote.price * 0.5, quote.price + drift);
          return { ...quote, price };
        }),
      );
    }, 1800);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="border-y border-line bg-panel/60">
      <div className="flex items-center justify-between gap-3 px-4 py-2 text-[10px] uppercase tracking-[0.16em] text-muted sm:px-6">
        <span>Simulated ticker</span>
        <span className="flex items-center gap-1.5 normal-case tracking-normal">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-up opacity-60" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-up" />
          </span>
          Live simulation feed
        </span>
      </div>
      <div className="relative overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]">
        <div className="flex w-max animate-marquee hover:[animation-play-state:paused]">
          {[...quotes, ...quotes].map((quote, index) => {
            const change = quote.price - quote.previous;
            const positive = change >= 0;
            return (
              <div
                key={`${quote.symbol}-${index}`}
                className="flex min-w-[220px] items-center gap-3 border-r border-line/70 px-4 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink">{quote.symbol}</p>
                  <p className="truncate text-[10px] text-muted">{quote.name}</p>
                </div>
                <div className="text-right">
                  <p className="tabular text-xs font-medium text-ink">{formatPrice(quote.symbol, quote.price)}</p>
                  <p className={cn("tabular flex items-center justify-end gap-0.5 text-[10px]", positive ? "text-up" : "text-down")}>
                    {positive ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                    {Math.abs((change / quote.previous) * 100).toFixed(2)}%
                  </p>
                </div>
                <span className="ml-1 rounded bg-up/10 px-1.5 py-0.5 text-[10px] font-medium text-up">{Math.round(quote.payout * 100)}%</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}