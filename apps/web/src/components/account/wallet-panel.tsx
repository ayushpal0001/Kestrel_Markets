"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, RotateCcw, Sparkles, Wallet } from "lucide-react";
import { authApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime, formatMoney } from "@/lib/format";
import { playSound } from "@/lib/sounds";
import { CURRENCIES, formatSimulated, simulatedUnits, SIMULATED_RATES } from "@/lib/rates";
import type { WalletLedgerEntry } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const MICROS = 1_000_000;

function formatMicros(value: string | number | undefined): string {
  if (!value) return "—";
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  return formatMoney(n / MICROS);
}

export function WalletPanel() {
  const { user, refresh } = useAuth();
  const [ledger, setLedger] = useState<WalletLedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refilling, setRefilling] = useState(false);
  const [notice, setNotice] = useState("");
  const [showFiat, setShowFiat] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setLedger(await authApi.walletLedger(20));
    } catch {
      setLedger([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const demo = user?.wallets.find((wallet) => wallet.accountType === "DEMO");
  const live = user?.wallets.find((wallet) => wallet.accountType === "LIVE");
  const usd = Number(demo?.balance ?? 0);

  const refills = useMemo(() => ledger.filter((entry) => entry.type === "DEMO_REFILL"), [ledger]);
  const today = new Date().toDateString();
  const refillsToday = refills.filter((entry) => new Date(entry.createdAt).toDateString() === today).length;
  const lastRefill = refills[0];

  async function refill() {
    setRefilling(true);
    setNotice("");
    try {
      const idempotencyKey =
        typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
      await authApi.refill(idempotencyKey);
      await refresh();
      await load();
      setNotice("Simulation balance credited. Virtual funds only; no real money moved.");
      playSound("confirm");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Refill failed");
      playSound("deny");
    } finally {
      setRefilling(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Wallet & ledger</h1>
          <p className="mt-1 text-sm text-muted">Double-entry simulation ledger with a rate-limited refill. All funds are virtual.</p>
        </div>
        <Badge variant="gold"><Sparkles className="h-3 w-3" /> SIMULATION</Badge>
      </div>

      {notice && <div className="rounded-xl border border-up/25 bg-up/5 p-3 text-xs text-up">{notice}</div>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Demo balance</CardDescription>
            <CardTitle className="font-mono text-xl tabular">{formatMoney(usd)}</CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] text-muted">Play USD · virtual wallet</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Live balance</CardDescription>
            <CardTitle className="font-mono text-xl tabular">{formatMoney(Number(live?.balance ?? 0))}</CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] text-muted">Real money is disabled</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Refills today</CardDescription>
            <CardTitle className="text-xl">{refillsToday} / 5</CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] text-muted">Cooldown: 10 minutes between refills</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Last refill</CardDescription>
            <CardTitle className="text-sm">{lastRefill ? formatDateTime(lastRefill.createdAt) : "—"}</CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] text-muted">{lastRefill ? lastRefill.memo : "No refills yet"}</CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2"><Wallet className="h-4 w-4 text-primary-light" /> Simulated multi-currency</CardTitle>
              <CardDescription>Display equivalents from simulated rates; not on-chain balances.</CardDescription>
            </div>
            <Button variant="secondary" size="sm" onClick={() => setShowFiat((value) => !value)} aria-pressed={showFiat}>
              {showFiat ? "Coin units" : "Fiat value"}
            </Button>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-muted">
                  <th className="py-2 font-medium">Currency</th>
                  <th className="py-2 text-right font-medium">{showFiat ? "USD value" : "Units"}</th>
                  <th className="py-2 text-right font-medium">Rate</th>
                </tr>
              </thead>
              <tbody>
                {CURRENCIES.map((code) => {
                  const amount = showFiat ? usd : simulatedUnits(usd, code);
                  return (
                    <tr key={code} className="border-t border-line/70">
                      <td className="py-2.5 font-medium text-ink">{code}</td>
                      <td className="py-2.5 text-right font-mono tabular text-ink">
                        {showFiat ? formatMoney(amount) : formatSimulated(amount, code)}
                      </td>
                      <td className="py-2.5 text-right font-mono text-[11px] text-muted">
                        1 USD = {(1 / (SIMULATED_RATES[code] ?? 1)).toFixed(code === "BTC" ? 8 : 6)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><RotateCcw className="h-4 w-4 text-gold" /> Refill simulation</CardTitle>
            <CardDescription>Add 1,000 Play USD to the demo wallet. Rate-limited and virtual.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button className="w-full" onClick={() => void refill()} disabled={refilling}>
              <RefreshCw className={`h-4 w-4 ${refilling ? "animate-spin" : ""}`} />
              {refilling ? "Refilling…" : "Refill +1,000 Play USD"}
            </Button>
            <p className="text-[11px] leading-relaxed text-muted">
              One refill per 10 minutes, up to 5 per day. Refills are posted to the double-entry ledger and reconciled against the wallet balance.
            </p>
            <div className="rounded-xl bg-elevated p-3 text-[11px] leading-relaxed text-muted">
              <p className="font-semibold text-ink">Why a ledger?</p>
              <p className="mt-1">Every credit has a matching debit in a system clearing account. The wallet balance is a display cache; the journal is the source of truth during the migration.</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Wallet ledger</CardTitle>
          <CardDescription>Latest double-entry journals. Postings are signed integer micro-units (debit positive).</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? <p className="py-6 text-sm text-muted">Loading ledger…</p> : ledger.length === 0 ? (
            <p className="py-6 text-sm text-muted">No double-entry journals yet. Refill the simulation to create the first one.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-xs">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wide text-muted">
                    <th className="py-2 font-medium">When</th>
                    <th className="py-2 font-medium">Type</th>
                    <th className="py-2 font-medium">Memo</th>
                    <th className="py-2 text-right font-medium">Balance after</th>
                    <th className="py-2 font-medium">Postings</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.map((entry) => (
                    <tr key={entry.id} className="border-t border-line/70 align-top">
                      <td className="py-3 text-muted">{formatDateTime(entry.createdAt)}</td>
                      <td className="py-3"><Badge>{entry.type}</Badge></td>
                      <td className="py-3 text-ink">{entry.memo}</td>
                      <td className="py-3 text-right font-mono tabular text-ink">{formatMicros(entry.balanceAfter)}</td>
                      <td className="py-3 text-muted">
                        {entry.postings.map((posting) => `${posting.accountCode} ${posting.amountMicros}`).join(" · ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}