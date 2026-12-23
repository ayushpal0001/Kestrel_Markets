"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowRight,
  Check,
  Flame,
  Loader2,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { describeProgressEvent } from "@/lib/progress";
import { useProgress } from "./progress-provider";

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-white/10 bg-bg/40 px-2.5 py-2">
      <p className="text-[10px] uppercase tracking-wide text-muted">{label}</p>
      <p className="text-sm font-semibold text-ink">{value}</p>
    </div>
  );
}

export function ProgressDashboard() {
  const { data, loading, checkIn } = useProgress();
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const pathname = usePathname();
  const locale = pathname?.split("/")[1] || "en";
  const base = `/${locale}`;

  const handleCheckIn = async () => {
    if (!data || data.checkedInToday || checking) return;
    setChecking(true);
    setNotice(null);
    const next = await checkIn();
    setChecking(false);
    if (!next) {
      setNotice("Couldn't check in. Please try again.");
      return;
    }
    const gained = Math.max(0, next.xp - data.xp);
    setNotice(
      gained > 0
        ? `Check-in complete. +${gained} XP and a ${next.streakDays}-day streak.`
        : "Check-in complete. Your streak is still growing.",
    );
  };

  const goalHref = (id: string) =>
    id.startsWith("trade") ? `${base}/terminal` : id.startsWith("casino") ? `${base}/casino` : `${base}/sports`;

  if (loading && !data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center text-sm text-muted">
        Loading your momentum…
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <Badge variant="gold" className="mb-4">
          <Flame className="h-3 w-3" /> Momentum
        </Badge>
        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Sign in to track your momentum</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          XP, levels, streaks, achievements and daily goals are tied to your demo account. Sign in to see your progress.
        </p>
        <Link href={`${base}/login`} className="mt-6 inline-block">
          <Button>Sign in</Button>
        </Link>
      </div>
    );
  }

  const claimedGoals = data.dailyGoals.filter((goal) => goal.claimed).length;
  const unlockedAchievements = data.achievements.filter((achievement) => achievement.unlocked).length;

  return (
    <div className="min-h-screen bg-bg">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
        <section className="relative overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-primary/15 via-panel to-panel p-6 sm:p-8">
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-gold/10 blur-3xl" />
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="gold">
                  <Flame className="h-3 w-3" /> {data.streakDays} day streak
                </Badge>
                {data.checkedInToday ? (
                  <Badge variant="green">
                    <Check className="h-3 w-3" /> Checked in today
                  </Badge>
                ) : (
                  <Badge>Daily check-in available</Badge>
                )}
              </div>
              <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Momentum</h1>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                XP is earned when trades, casino rounds and sports bets settle. Levels, streaks, achievements and
                daily goals turn every session into a reason to come back.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                {data.checkedInToday ? (
                  <Button variant="secondary" disabled>
                    <Check className="h-4 w-4" /> Checked in today
                  </Button>
                ) : (
                  <Button onClick={handleCheckIn} disabled={checking}>
                    {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                    {checking ? "Checking in…" : "Check in · +5 XP"}
                  </Button>
                )}
                <Link href={`${base}/terminal`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
                  Open terminal <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              {notice && (
                <p className="mt-3 text-sm font-medium text-gold" role="status">
                  {notice}
                </p>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:w-[400px]">
              <Card className="border-white/10 bg-white/[0.04]">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Level {data.level}</CardTitle>
                  <CardDescription>
                    {data.xp} of {data.xpForNext} XP
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-3">
                  <div className="h-2 overflow-hidden rounded-full bg-white/10">
                    <span
                      className="block h-full rounded-full bg-gradient-to-r from-primary to-amber-300 transition-all duration-500"
                      style={{ width: `${Math.max(0, Math.min(100, data.levelPercent))}%` }}
                    />
                  </div>
                  <p className="mt-2 text-[11px] text-muted">
                    {Math.max(0, data.xpForNext - data.xp)} XP to level {data.level + 1}
                  </p>
                </CardContent>
              </Card>
              <Card className="border-white/10 bg-white/[0.04]">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Totals</CardTitle>
                  <CardDescription>Lifetime activity</CardDescription>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-2 pt-3 text-[11px]">
                  <Stat label="Trades settled" value={data.totals.tradesSettled} />
                  <Stat label="Casino rounds" value={data.totals.casinoRounds} />
                  <Stat label="Sports bets" value={data.totals.sportsBets} />
                  <Stat label="Check-ins" value={data.totals.checkIns} />
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] text-muted">
          <span>
            {data.totals.tradesWon} trades won · {data.totals.casinoWins} casino wins · {data.totals.sportsWins} sports wins
          </span>
          <span aria-hidden>·</span>
          <span>
            {data.totals.manualCashouts} manual cash-outs · {data.totals.daysRewarded} days rewarded
          </span>
        </div>

        <section className="mt-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold tracking-tight">Daily challenge</h2>
              <p className="mt-1 text-sm text-muted">
                Complete goals today; rewards are added automatically when you finish.
              </p>
            </div>
            <Badge variant="blue">
              {claimedGoals}/{data.dailyGoals.length} claimed
            </Badge>
          </div>
          <div className="mt-4 grid gap-3 lg:grid-cols-3">
            {data.dailyGoals.map((goal) => (
              <Card key={goal.id} className="overflow-hidden">
                <CardContent className="p-5">
                  <div className="flex items-start gap-3">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
                      <Target className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <Link href={goalHref(goal.id)} className="text-sm font-semibold transition-colors hover:text-primary">
                          {goal.title}
                        </Link>
                        {goal.claimed ? (
                          <Badge variant="green">
                            <Check className="h-3 w-3" /> Claimed
                          </Badge>
                        ) : (
                          <span className="shrink-0 text-[11px] text-muted">
                            {goal.progress}/{goal.target}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted">{goal.description}</p>
                      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <span
                          className="block h-full rounded-full bg-gradient-to-r from-primary to-amber-300 transition-all duration-500"
                          style={{
                            width: `${Math.min(100, (goal.progress / Math.max(1, goal.target)) * 100)}%`,
                          }}
                        />
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
                        <span>
                          {goal.progress} / {goal.target}
                        </span>
                        <span className="text-gold">+{goal.xp} XP</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section className="mt-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold tracking-tight">Achievements</h2>
              <p className="mt-1 text-sm text-muted">
                Milestones across trading, casino and sports. Unlocked achievements award bonus XP.
              </p>
            </div>
            <Badge variant="gold">
              {unlockedAchievements}/{data.achievements.length} unlocked
            </Badge>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.achievements.map((achievement) => (
              <div
                key={achievement.id}
                className={cn(
                  "rounded-2xl border p-4 transition-colors",
                  achievement.unlocked
                    ? "border-gold/30 bg-gold/[0.06]"
                    : "border-line bg-panel2/50 opacity-80",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={cn(
                      "grid h-9 w-9 place-items-center rounded-xl",
                      achievement.unlocked ? "bg-gold/15 text-gold" : "bg-white/5 text-muted",
                    )}
                  >
                    <Trophy className="h-4 w-4" />
                  </div>
                  {achievement.unlocked && <Badge variant="gold">Unlocked</Badge>}
                </div>
                <p className="mt-3 text-sm font-semibold">{achievement.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">{achievement.description}</p>
                <div className="mt-3 flex items-center justify-between text-[11px] text-muted">
                  <span>
                    {Math.min(achievement.progress, achievement.target)}/{achievement.target}
                  </span>
                  <span>+{achievement.xp} XP</span>
                </div>
                {!achievement.unlocked && (
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
                    <span
                      className="block h-full rounded-full bg-white/30"
                      style={{
                        width: `${Math.min(100, (achievement.progress / Math.max(1, achievement.target)) * 100)}%`,
                      }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="mt-8 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <Card>
            <CardHeader>
              <CardTitle>Today&apos;s activity</CardTitle>
              <CardDescription>Lifetime counters from settled outcomes and check-ins.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Stat label="Trades won" value={data.totals.tradesWon} />
              <Stat label="Casino wins" value={data.totals.casinoWins} />
              <Stat label="Sports wins" value={data.totals.sportsWins} />
              <Stat label="Manual cash-outs" value={data.totals.manualCashouts} />
              <Stat label="Check-ins" value={data.totals.checkIns} />
              <Stat label="Days rewarded" value={data.totals.daysRewarded} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent momentum</CardTitle>
              <CardDescription>The latest XP events on your account.</CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              {data.recent.length === 0 ? (
                <div className="py-6 text-center text-sm text-muted">
                  No activity yet. Your first settled trade or casino round will appear here.
                </div>
              ) : (
                <ul className="divide-y divide-white/5">
                  {data.recent.slice(0, 6).map((event, index) => (
                    <li key={`${event.key}-${index}`} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm text-ink">{describeProgressEvent(event)}</p>
                        <p className="text-[11px] text-muted">
                          {new Date(event.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium",
                          event.xp > 0
                            ? "border-gold/30 bg-gold/10 text-gold"
                            : "border-line bg-panel2 text-muted",
                        )}
                      >
                        {event.xp > 0 ? `+${event.xp} XP` : "—"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </section>

        <section className="mt-8 grid gap-3 md:grid-cols-3">
          <Link
            href={`${base}/terminal`}
            className="group rounded-2xl border border-line bg-panel2/50 p-5 transition-colors hover:border-primary/40"
          >
            <Zap className="h-5 w-5 text-primary" />
            <p className="mt-3 text-sm font-semibold">Trade</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Settle Up/Down trades to earn XP and unlock trader achievements.
            </p>
          </Link>
          <Link
            href={`${base}/casino`}
            className="group rounded-2xl border border-line bg-panel2/50 p-5 transition-colors hover:border-primary/40"
          >
            <Sparkles className="h-5 w-5 text-primary" />
            <p className="mt-3 text-sm font-semibold">Casino</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Play instant rounds and Crash to earn XP, cash-out milestones and wins.
            </p>
          </Link>
          <Link
            href={`${base}/sports`}
            className="group rounded-2xl border border-line bg-panel2/50 p-5 transition-colors hover:border-primary/40"
          >
            <Trophy className="h-5 w-5 text-primary" />
            <p className="mt-3 text-sm font-semibold">Sports</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Place bets on scheduled events to earn XP and sports milestones.
            </p>
          </Link>
        </section>

        <p className="mt-6 text-center text-[11px] text-muted">
          Simulated funds only. Real-money trading and deposits are disabled. Progress is tied to your demo account.
        </p>
      </div>
    </div>
  );
}