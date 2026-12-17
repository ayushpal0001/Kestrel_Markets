"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  time: string;
  tone: "gold" | "violet" | "neutral";
}

const items: NotificationItem[] = [
  {
    id: "n1",
    title: "Simulation mode is active",
    body: "All funds are virtual and all prices are simulated. Real-money trading remains disabled.",
    time: "Just now",
    tone: "gold",
  },
  {
    id: "n2",
    title: "Markets phase 2 is next",
    body: "Central order books, oracle resolution and redemption are in the build pipeline.",
    time: "1h ago",
    tone: "violet",
  },
  {
    id: "n3",
    title: "Tip: check the payout before you commit",
    body: "Every trade shows payout, fees and max payout before confirmation. No hidden spread on demo prices.",
    time: "Yesterday",
    tone: "neutral",
  },
];

export function NotificationsMenu({ locale }: { locale: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label="Notifications"
        className="relative grid h-9 w-9 place-items-center rounded-xl border border-line bg-panel2 text-muted transition-colors hover:border-white/20 hover:text-ink"
      >
        <Bell className="h-4 w-4" />
        <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-gold ring-2 ring-panel" aria-label="3 demo notifications" />
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-line bg-panel shadow-glow">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="text-sm font-semibold text-ink">Notifications</p>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close notifications" className="rounded-lg p-1 text-muted hover:bg-white/5 hover:text-ink">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex items-center gap-2 border-b border-line px-4 py-2 text-[10px] text-muted">
            <CheckCheck className="h-3.5 w-3.5 text-up" /> Demo notifications only — no real account alerts yet.
          </div>
          <div className="max-h-[24rem] overflow-y-auto p-1.5">
            {items.map((item) => (
              <div key={item.id} className="rounded-xl px-3 py-2.5 transition-colors hover:bg-white/5">
                <div className="flex items-center gap-2">
                  <span className={cn("h-1.5 w-1.5 rounded-full", item.tone === "gold" ? "bg-gold" : item.tone === "violet" ? "bg-primary" : "bg-muted")} />
                  <p className="text-xs font-semibold text-ink">{item.title}</p>
                  <span className="ml-auto text-[10px] text-muted">{item.time}</span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">{item.body}</p>
              </div>
            ))}
          </div>
          <div className="border-t border-line px-4 py-2 text-[10px] text-muted">
            Alerts for fills, resolution and price targets will appear here in Phase 2.
          </div>
        </div>
      )}
    </div>
  );
}