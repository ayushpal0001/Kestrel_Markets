"use client";

import Link from "next/link";
import { Flame, Trophy } from "lucide-react";
import { useProgress } from "./progress-provider";

export function ProgressWidget({ href }: { href: string }) {
  const { data, loading } = useProgress();

  if (loading && !data) {
    return (
      <div
        className="hidden xl:flex items-center gap-2 rounded-xl border border-line bg-panel2 px-2.5 py-1.5"
        aria-hidden
      >
        <span className="h-7 w-7 animate-pulse rounded-lg bg-white/10" />
        <span className="h-6 w-24 animate-pulse rounded-lg bg-white/10" />
      </div>
    );
  }

  if (!data) return null;

  const pct = Math.max(0, Math.min(100, data.levelPercent));

  return (
    <Link
      href={href}
      aria-label={`Momentum: level ${data.level}, ${data.streakDays} day streak, ${data.xp} XP`}
      className="group hidden xl:flex items-center gap-2 rounded-xl border border-line bg-panel2 py-1.5 pl-1.5 pr-2.5 transition-colors hover:border-primary/40"
    >
      <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary/15 text-[11px] font-black text-primary">
        L{data.level}
      </span>
      <span className="w-24">
        <span className="flex items-center justify-between gap-2 text-[10px] font-medium text-muted">
          <span>
            XP {data.xp}/{data.xpForNext}
          </span>
          <span className="flex items-center gap-0.5 text-amber-300">
            <Flame className="h-3 w-3" />
            {data.streakDays}
          </span>
        </span>
        <span className="mt-1 block h-1 overflow-hidden rounded-full bg-white/10">
          <span
            className="block h-full rounded-full bg-gradient-to-r from-primary to-amber-300 transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </span>
      </span>
      <Trophy className="h-4 w-4 text-muted transition-colors group-hover:text-ink" />
    </Link>
  );
}