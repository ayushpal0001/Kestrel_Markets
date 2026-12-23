"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Command, Search, Sparkles } from "lucide-react";
import { assetsApi } from "@/lib/api";
import type { Asset } from "@/lib/types";

interface PageItem {
  key: string;
  label: string;
  href: string;
  group: "Pages" | "Products";
}

const pages: PageItem[] = [
  { key: "markets", label: "Markets", href: "/markets", group: "Products" },
  { key: "terminal", label: "Trading terminal", href: "/terminal", group: "Pages" },
  { key: "progress", label: "Momentum", href: "/progress", group: "Pages" },
  { key: "sports", label: "Sportsbook", href: "/sports", group: "Products" },
  { key: "casino", label: "Casino", href: "/casino", group: "Products" },
  { key: "account", label: "Demo account", href: "/account", group: "Pages" },
  { key: "wallet", label: "Wallet & ledger", href: "/account/wallet", group: "Pages" },
  { key: "deposits", label: "Deposits & withdrawals", href: "/deposits", group: "Pages" },
  { key: "education", label: "Education", href: "/education", group: "Pages" },
  { key: "help", label: "Help center", href: "/help", group: "Pages" },
];

export function CommandPalette({ open, onClose, locale }: { open: boolean; onClose: () => void; locale: string }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [assets, setAssets] = useState<Asset[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActive(0);
    const timer = setTimeout(() => inputRef.current?.focus(), 20);
    if (assets.length === 0) {
      assetsApi
        .list({ limit: 40 })
        .then(setAssets)
        .catch(() => setAssets([]));
    }
    return () => clearTimeout(timer);
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pageHits = pages.filter(
      (page) => !q || page.label.toLowerCase().includes(q) || page.key.includes(q),
    );
    const assetHits = assets.filter(
      (asset) =>
        !q ||
        asset.symbol.toLowerCase().includes(q) ||
        asset.name.toLowerCase().includes(q) ||
        asset.category.toLowerCase().includes(q),
    );
    return [
      ...pageHits.slice(0, 5).map((page) => ({ ...page, type: "page" as const })),
      ...assetHits.slice(0, 8).map((asset) => ({
        key: asset.symbol,
        label: `${asset.symbol} — ${asset.name}`,
        href: `/${locale}/assets`,
        group: "Markets" as const,
        meta: asset.category,
        type: "asset" as const,
      })),
    ];
  }, [assets, locale, query]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActive((value) => Math.min(results.length - 1, value + 1));
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setActive((value) => Math.max(0, value - 1));
      }
      if (event.key === "Enter" && results[active]) {
        event.preventDefault();
        router.push(results[active].href);
        onClose();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [active, onClose, results, router]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center bg-bg/80 px-4 pt-[10vh] backdrop-blur-sm">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-line bg-panel shadow-2xl" role="dialog" aria-modal="true" aria-label="Search Kestrel">
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-muted" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search markets, assets and pages…"
            className="min-w-0 flex-1 bg-transparent py-1 text-sm text-ink placeholder:text-muted focus-visible:outline-none"
            aria-label="Search markets, assets and pages"
            role="combobox"
            aria-expanded="true"
            aria-controls="command-results"
            aria-autocomplete="list"
          />
          <kbd className="hidden shrink-0 rounded-md border border-line bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-muted sm:inline">
            ESC
          </kbd>
        </div>

        <div className="flex items-center gap-2 border-b border-line px-4 py-2 text-[11px] text-muted">
          <Sparkles className="h-3.5 w-3.5 text-gold" />
          <span>Simulation mode · virtual funds · no real money</span>
        </div>

        <div ref={listRef} id="command-results" role="listbox" aria-label="Search results" className="max-h-[52vh] overflow-y-auto p-2">
          {results.length === 0 && <p className="px-3 py-8 text-center text-sm text-muted">No matches. Try a symbol like BTC/USD or a page like Wallet.</p>}
          {results.map((result, index) => {
            const Icon = result.type === "asset" ? Search : ArrowUpRight;
            return (
              <button
                key={`${result.type}-${result.key}`}
                type="button"
                role="option"
                aria-selected={index === active}
                onClick={() => {
                  router.push(result.href);
                  onClose();
                }}
                onMouseEnter={() => setActive(index)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${
                  index === active ? "bg-elevated text-ink" : "text-muted hover:bg-white/5 hover:text-ink"
                }`}
              >
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg border ${index === active ? "border-primary/40 bg-primary/15 text-primary-light" : "border-line bg-bg/60"}`}>
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-ink">{result.label}</span>
                  <span className="block text-[11px] text-muted">
                    {result.type === "asset" ? `${(result as any).meta} · simulated` : result.group}
                  </span>
                </span>
                <kbd className="hidden shrink-0 rounded-md border border-line bg-bg px-1.5 py-0.5 font-mono text-[10px] text-muted md:inline">
                  <Command className="inline h-3 w-3" />
                </kbd>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2 text-[11px] text-muted">
          <span><kbd className="rounded border border-line px-1 font-mono">↑</kbd><kbd className="rounded border border-line px-1 font-mono">↓</kbd> navigate</span>
          <span><kbd className="rounded border border-line px-1 font-mono">↵</kbd> open</span>
          <span className="text-gold">Simulated data</span>
        </div>
      </div>
    </div>
  );
}