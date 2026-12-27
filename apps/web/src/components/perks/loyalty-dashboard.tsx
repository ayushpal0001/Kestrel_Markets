"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Medal, Sparkles, Ticket, TrendingUp, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoney } from "@/lib/format";
import { loyaltyApi, type LoyaltySnapshot } from "@/lib/perks";

function NumberValue({ value }: { value: string }) {
  return <span className="tabular">{formatMoney(Number(value))}</span>;
}

export function LoyaltyDashboard() {
  const pathname = usePathname();
  const locale = pathname?.split("/")[1] || "en";
  const [data, setData] = useState<LoyaltySnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await loyaltyApi.me());
      setError("");
    } catch {
      setError("Could not load your loyalty summary. Refresh the page to try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-56 animate-pulse rounded-lg bg-white/5" />
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="h-32 animate-pulse rounded-2xl bg-white/5" />
          <div className="h-32 animate-pulse rounded-2xl bg-white/5" />
          <div className="h-32 animate-pulse rounded-2xl bg-white/5" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-white/10 bg-panel p-6">
        <p className="text-sm text-ink">{error || "Your loyalty summary is unavailable."}</p>
        <Button variant="secondary" className="mt-4" onClick={() => void load()}>
          Try again
        </Button>
      </div>
    );
  }

  const nextMin = data.nextTier ? Number(data.nextTier.minTurnover) : null;
  const lifetime = Number(data.lifetimeTurnover);
  const progress = nextMin && nextMin > 0 ? Math.min(100, Math.round((lifetime / nextMin) * 100)) : 100;
  const remaining = nextMin ? Math.max(0, nextMin - lifetime) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">Loyalty</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">VIP tier &amp; daily rakeback</h1>
          <p className="mt-1 text-sm text-muted">
            Rakeback accrues daily on settled stakes in the simulation and is credited to your demo wallet.
          </p>
        </div>
        <Badge variant="gold"><Trophy className="mr-1 h-3 w-3" /> Simulated rewards</Badge>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2"><Medal className="h-4 w-4 text-gold" /> {data.tier.name}</CardTitle>
            <Badge>{data.tier.rate} rakeback</Badge>
          </div>
          <CardDescription>Lifetime settled turnover and progress to the next tier.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-muted">Lifetime turnover</p>
                  <p className="mt-1 text-lg font-semibold tabular text-ink"><NumberValue value={data.lifetimeTurnover} /></p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-muted">Next tier</p>
                  <p className="mt-1 text-lg font-semibold tabular text-ink">
                    {data.nextTier ? data.nextTier.name : "Top tier"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-muted">Remaining</p>
                  <p className="mt-1 text-lg font-semibold tabular text-ink">
                    {nextMin ? <NumberValue value={remaining.toFixed(2)} /> : "—"}
                  </p>
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between text-xs text-muted">
                  <span>{nextMin && data.nextTier ? `Progress to ${data.nextTier.name}` : "Highest tier reached"}</span>
                  <span className="tabular">{progress}%</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-gradient-to-r from-accent to-gold" style={{ width: `${progress}%` }} />
                </div>
              </div>
            </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><TrendingUp className="h-4 w-4 text-up" /> Today</CardTitle>
            <CardDescription>UTC day {new Date(data.today.start).toLocaleDateString()}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted">Turnover</span>
              <span className="tabular font-medium text-ink"><NumberValue value={data.today.turnover} /></span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted">Accrual</span>
              <span className="tabular font-medium text-up"><NumberValue value={data.today.accrualAmount} /></span>
            </div>
            {Number(data.today.topUp) > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-muted">Top-up</span>
                <span className="tabular font-medium text-ink"><NumberValue value={data.today.topUp} /></span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-muted">Status</span>
              {data.today.credited ? <Badge variant="green">Credited</Badge> : <Badge>Waiting for turnover</Badge>}
            </div>
            <div className="rounded-xl border border-white/10 bg-bg/50 p-3 text-xs leading-relaxed text-muted">
              Accrual rate: {data.tier.rate} of settled turnover. A top-up is credited when the same day&apos;s
              accrual grows; the ledger records each credit separately.
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-accent" /> Recent accruals</CardTitle>
          <CardDescription>The last ten daily periods for your account.</CardDescription>
        </CardHeader>
        <CardContent>
          {data.recent.length === 0 ? (
            <p className="text-sm text-muted">No accruals yet. Place a demo trade or casino round and this page will update.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="text-[11px] uppercase tracking-wide text-muted">
                  <tr>
                    <th className="pb-2 font-medium">Period</th>
                    <th className="pb-2 font-medium">Tier</th>
                    <th className="pb-2 font-medium">Turnover</th>
                    <th className="pb-2 text-right font-medium">Rakeback</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.recent.map((row) => (
                    <tr key={row.id}>
                      <td className="py-2.5 text-muted">{new Date(row.periodStart).toLocaleDateString()}</td>
                      <td className="py-2.5 font-medium text-ink">{row.tierCode}</td>
                      <td className="py-2.5 tabular text-muted"><NumberValue value={row.turnover} /></td>
                      <td className="py-2.5 text-right tabular font-medium text-up"><NumberValue value={row.amount} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2"><CardDescription>Trades settled</CardDescription></CardHeader>
          <CardContent><p className="text-2xl font-semibold tabular text-ink">{data.totals.trades}</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardDescription>Casino rounds</CardDescription></CardHeader>
          <CardContent><p className="text-2xl font-semibold tabular text-ink">{data.totals.casinoRounds}</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardDescription>Sports bets</CardDescription></CardHeader>
          <CardContent><p className="text-2xl font-semibold tabular text-ink">{data.totals.sportsBets}</p></CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-gold/20 bg-gold/5 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold text-ink"><Ticket className="h-4 w-4 text-gold" /> Promo codes &amp; affiliate commissions</p>
          <p className="mt-1 text-xs text-muted">Redeem a wallet-credit code, or review commissions earned as a referrer.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/${locale}/promotions`}><Button variant="secondary">Promotions <ArrowRight className="ml-1 h-4 w-4" /></Button></Link>
          <Link href={`/${locale}/affiliate/dashboard`}><Button>Affiliate dashboard</Button></Link>
        </div>
      </div>
    </div>
  );
}