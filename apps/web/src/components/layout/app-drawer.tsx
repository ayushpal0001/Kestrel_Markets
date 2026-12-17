"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Columns3, MessageSquare, Sparkles, X } from "lucide-react";
import { authApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime, formatMoney } from "@/lib/format";
import type { Trade } from "@/lib/types";
import { cn } from "@/lib/utils";

type Tab = "chat" | "live" | "slip";

const rooms = [
  { name: "General", members: "1,204 online", tone: "violet" },
  { name: "Trading", members: "486 online", tone: "green" },
  { name: "Sports", members: "312 online", tone: "gold" },
  { name: "Casino", members: "277 online", tone: "red" },
];

const chatMessages = [
  { author: "Demo user", time: "09:41", text: "Remember: the demo balance is virtual. Check the payout before you commit." },
  { author: "Kestrel", time: "09:38", text: "Simulation mode is on. Real-money trading is disabled." },
  { author: "Demo user", time: "09:35", text: "The market page shows the order book, tape and rules." },
];

export function AppDrawer({
  open,
  onClose,
  defaultTab = "chat",
}: {
  open: boolean;
  onClose: () => void;
  defaultTab?: Tab;
}) {
  const pathname = usePathname();
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>(defaultTab);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) setTab(defaultTab);
  }, [open, defaultTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || tab !== "live") return;
    let active = true;
    setLoading(true);
    authApi
      .trades(8)
      .then((data) => {
        if (active) setTrades(data);
      })
      .catch(() => {
        if (active) setTrades([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, tab]);

  if (!open) return null;

  return (
    <>
      <div className="fixed inset-0 z-40 bg-bg/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <aside
        className="fixed right-0 top-0 z-50 flex h-full w-full max-w-[440px] flex-col border-l border-line bg-panel shadow-2xl sm:h-[calc(100vh-2rem)] sm:m-4 sm:rounded-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="Chat, live bets and bet slip"
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary-light" />
            <p className="text-sm font-semibold text-ink">Workspace</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close workspace drawer" className="rounded-lg p-1.5 text-muted hover:bg-white/5 hover:text-ink">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 border-b border-line" role="tablist" aria-label="Drawer tabs">
          {[
            { id: "chat", label: "Chat", icon: MessageSquare },
            { id: "live", label: "Live bets", icon: Columns3 },
            { id: "slip", label: "Bet slip", icon: Sparkles },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id as Tab)}
                className={cn(
                  "flex items-center justify-center gap-1.5 px-2 py-2.5 text-[11px] font-medium transition-colors",
                  tab === item.id ? "bg-elevated text-ink" : "text-muted hover:text-ink",
                )}
              >
                <Icon className="h-3.5 w-3.5" /> {item.label}
              </button>
            );
          })}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {tab === "chat" && (
            <div className="p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-ink">Global room</p>
                <span className="rounded-full border border-line bg-bg/60 px-2 py-0.5 text-[10px] text-muted">Demo</span>
              </div>
              <div className="mt-3 space-y-2">
                {chatMessages.map((message, index) => (
                  <div key={index} className="rounded-xl border border-line bg-bg/50 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold text-primary-light">{message.author}</p>
                      <span className="font-mono text-[10px] text-muted">{message.time}</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted">{message.text}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-xl border border-gold/20 bg-gold/5 p-3 text-[11px] leading-relaxed text-muted">
                <p className="font-semibold text-gold">Chat is a demo surface.</p>
                <p className="mt-1">Rooms, slow mode, moderation, tips, rain and reporting arrive with the social phase. Nothing here is real-user content.</p>
              </div>
            </div>
          )}

          {tab === "live" && (
            <div className="p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-ink">Your recent bets</p>
                <span className="rounded-full border border-gold/20 bg-gold/10 px-2 py-0.5 text-[10px] font-semibold text-gold">DEMO</span>
              </div>
              <p className="mt-1 text-[11px] text-muted">The public live feed is built with the sportsbook and casino phases. This shows your own settled/pending trades.</p>
              <div className="mt-3 space-y-2">
                {loading && <p className="py-6 text-center text-xs text-muted">Loading…</p>}
                {!loading && trades.length === 0 && (
                  <p className="py-6 text-center text-xs text-muted">No trades yet. Place a demo trade to see it here.</p>
                )}
                {trades.map((trade) => (
                  <div key={trade.id} className="rounded-xl border border-line bg-bg/50 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-ink">{trade.asset.symbol}</p>
                      <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold", trade.outcome === "WIN" ? "bg-up/15 text-up" : trade.outcome === "LOSS" ? "bg-loss/15 text-loss" : "bg-elevated text-muted")}>
                        {trade.outcome}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-muted">
                      {trade.direction} · {formatMoney(Number(trade.stake))} stake · entry {trade.entryPrice}
                    </p>
                    <p className="mt-1 text-[10px] text-muted">
                      {trade.settledAt ? `Settled ${formatDateTime(trade.settledAt)}` : `Expires ${formatDateTime(trade.expiryAt)}`}
                      {trade.outcome === "WIN" ? ` · payout ${formatMoney(Number(trade.payout))}` : ""}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "slip" && (
            <div className="p-4">
              <p className="text-xs font-semibold text-ink">Bet slip</p>
              <p className="mt-1 text-xs text-muted">No selections yet. Markets, sportsbook and casino bets arrive with their phases.</p>
              <div className="mt-4 rounded-xl border border-line bg-bg/50 p-4 text-center">
                <Sparkles className="mx-auto h-6 w-6 text-primary-light" />
                <p className="mt-2 text-xs font-semibold text-ink">Slip is empty</p>
                <p className="mt-1 text-[11px] text-muted">Add a selection to see stake, odds, potential payout and fees in one place.</p>
                <Link href={`/${pathname?.startsWith("/ar") ? "ar" : "en"}/assets`} onClick={onClose}>
                  <span className="mt-3 inline-flex rounded-xl bg-primary px-3 py-2 text-[11px] font-semibold text-white">Browse markets</span>
                </Link>
              </div>
              <div className="mt-4 rounded-xl border border-line p-3 text-[11px] leading-relaxed text-muted">
                <p className="font-semibold text-ink">Slip will include</p>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  <li>Singles, accumulators and same-game multis</li>
                  <li>Odds-change acceptance and cash-out quotes</li>
                  <li>Max payout/stake limits and responsible-gambling checks</li>
                </ul>
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-line px-4 py-2 text-[10px] text-muted">
          {user ? `Signed in as ${user.name} · demo environment` : "Signed out · demo environment"}
        </div>
      </aside>
    </>
  );
}