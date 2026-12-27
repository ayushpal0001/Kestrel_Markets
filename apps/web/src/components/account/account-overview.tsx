"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Loader2, RotateCcw, Sparkles } from "lucide-react";
import { apiFetch, authApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime, formatMoney } from "@/lib/format";
import type { LedgerEntry, Trade } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export function AccountOverview() {
  const { user, refresh } = useAuth();
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [loading, setLoading] = useState(true);
  const [resetting, setResetting] = useState(false);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ledgerData, tradesData] = await Promise.all([apiFetch<LedgerEntry[]>("/users/me/ledger?limit=20"), apiFetch<Trade[]>("/users/me/trades?limit=10")]);
      setLedger(ledgerData);
      setTrades(tradesData);
    } catch {
      setLedger([]);
      setTrades([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function resetDemo() {
    setResetting(true);
    setNotice("");
    try {
      await authApi.resetDemo();
      await refresh();
      await load();
      setNotice("Demo balance reset to the starting amount. The change is recorded in your ledger and audit trail.");
    } catch {
      setNotice("Could not reset the demo balance. Please try again.");
    } finally {
      setResetting(false);
    }
  }

  const demo = user?.wallets.find((wallet) => wallet.accountType === "DEMO");
  const live = user?.wallets.find((wallet) => wallet.accountType === "LIVE");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Demo overview</h1>
        <p className="mt-1 text-sm text-muted">A simulation workspace with virtual funds. Nothing here moves real money.</p>
      </div>

      {notice && (
        <div className="rounded-xl border border-up/25 bg-up/5 p-3 text-xs text-up">{notice}</div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Demo balance</CardDescription>
            <CardTitle className="tabular text-xl">{formatMoney(demo?.balance ?? 0)}</CardTitle>
          </CardHeader>
          <CardContent>
            <Badge variant="green">Virtual funds</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Live balance</CardDescription>
            <CardTitle className="tabular text-xl">{formatMoney(live?.balance ?? 0)}</CardTitle>
          </CardHeader>
          <CardContent>
            <Badge>Disabled</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Account tier</CardDescription>
            <CardTitle className="text-xl">{user?.tier}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted">Tiers apply to future real-money accounts.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>KYC status</CardDescription>
            <CardTitle className="text-xl">{user?.kycStatus}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted">Required for real withdrawals and future live accounts.</p>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-accent/25 bg-accent/5 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold text-ink"><Sparkles className="h-4 w-4 text-accent" /> Ready to practise?</p>
          <p className="mt-1 text-xs text-muted">Open the asset catalogue, pick a market and place a small demo trade. The terminal is the next release milestone.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/en/account/wallet">
            <Button variant="secondary">Wallet & ledger</Button>
          </Link>
          <Link href="/en/assets">
            <Button>Browse markets <ArrowRight className="h-4 w-4" /></Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Link href="/en/loyalty" className="rounded-2xl border border-white/10 bg-panel p-4 transition-colors hover:border-accent/40">
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">Loyalty</p>
          <p className="mt-1 text-sm font-medium text-ink">VIP tier &amp; daily rakeback</p>
          <p className="mt-1 text-xs text-muted">Accruals, tier progress and recent demo rewards.</p>
        </Link>
        <Link href="/en/promotions" className="rounded-2xl border border-white/10 bg-panel p-4 transition-colors hover:border-accent/40">
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">Promotions</p>
          <p className="mt-1 text-sm font-medium text-ink">Redeem demo wallet credits</p>
          <p className="mt-1 text-xs text-muted">Active codes, uses left and redemption status.</p>
        </Link>
        <Link href="/en/affiliate/dashboard" className="rounded-2xl border border-white/10 bg-panel p-4 transition-colors hover:border-accent/40">
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">Affiliate</p>
          <p className="mt-1 text-sm font-medium text-ink">Commissions from referred users</p>
          <p className="mt-1 text-xs text-muted">Pending and paid revenue-share commissions.</p>
        </Link>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>Recent trades</CardTitle>
            <CardDescription>Your demo trades appear here after they are placed and settled.</CardDescription>
          </div>
          <Badge>{trades.length} shown</Badge>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">
              <div className="h-10 animate-pulse rounded-lg bg-white/5" />
              <div className="h-10 animate-pulse rounded-lg bg-white/5" />
            </div>
          ) : trades.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line p-8 text-center">
              <p className="text-sm font-medium text-ink">No trades yet</p>
              <p className="mt-1 text-xs text-muted">When you place a trade, the outcome and P/L will show up here.</p>
              <Link href="/en/assets" className="mt-3 inline-block text-xs font-medium text-accent hover:underline">Open the asset catalogue</Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="text-[11px] uppercase tracking-wide text-muted">
                  <tr>
                    <th className="pb-2 font-medium">Asset</th>
                    <th className="pb-2 font-medium">Direction</th>
                    <th className="pb-2 font-medium">Stake</th>
                    <th className="pb-2 font-medium">Payout</th>
                    <th className="pb-2 font-medium">Outcome</th>
                    <th className="pb-2 font-medium">Expires</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {trades.map((trade) => (
                    <tr key={trade.id}>
                      <td className="py-2.5 font-medium text-ink">{trade.asset.symbol}</td>
                      <td className={`py-2.5 font-medium ${trade.direction === "UP" ? "text-up" : "text-down"}`}>{trade.direction === "UP" ? "Up" : "Down"}</td>
                      <td className="tabular py-2.5 text-muted">{formatMoney(trade.stake)}</td>
                      <td className="tabular py-2.5 text-muted">{Math.round(trade.payoutRate * 100)}%</td>
                      <td className="py-2.5">
                        <Badge variant={trade.outcome === "WIN" ? "green" : trade.outcome === "LOSS" ? "red" : "default"}>{trade.outcome}</Badge>
                      </td>
                      <td className="py-2.5 text-muted">{formatDateTime(trade.expiryAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Wallet ledger</CardTitle>
          <CardDescription>Every credit and debit, including the demo opening bonus.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="h-24 animate-pulse rounded-lg bg-white/5" />
          ) : ledger.length === 0 ? (
            <p className="text-sm text-muted">No ledger entries yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {ledger.map((entry) => (
                <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-ink">{entry.type.replaceAll("_", " ").toLowerCase()}</p>
                    <p className="text-[11px] text-muted">{formatDateTime(entry.createdAt)} · {entry.accountType.toLowerCase()}</p>
                  </div>
                  <div className="text-right">
                    <p className={`tabular font-medium ${Number(entry.amount) >= 0 ? "text-up" : "text-down"}`}>
                      {Number(entry.amount) >= 0 ? "+" : ""}{formatMoney(entry.amount)}
                    </p>
                    <p className="tabular text-[11px] text-muted">Balance: {formatMoney(entry.balanceAfter)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Button variant="secondary" onClick={resetDemo} disabled={resetting}>
              {resetting ? <><Loader2 className="h-4 w-4 animate-spin" /> Resetting…</> : <><RotateCcw className="h-4 w-4" /> Reset demo balance</>}
            </Button>
            <Button variant="ghost" onClick={() => void load()}>Refresh</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}