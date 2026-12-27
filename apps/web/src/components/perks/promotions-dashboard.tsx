"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Gift, Loader2, Ticket, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth";
import { formatMoney } from "@/lib/format";
import { promoApi, type Promo } from "@/lib/perks";

function describePromo(promo: Promo) {
  if (promo.type === "WALLET_CREDIT") return { label: "Wallet credit", className: "text-up" };
  if (promo.type === "PERCENT") return { label: "Deposit bonus", className: "text-gold" };
  return { label: "Fixed deposit credit", className: "text-gold" };
}

export function PromotionsDashboard() {
  const pathname = usePathname();
  const locale = pathname?.split("/")[1] || "en";
  const { user, refresh } = useAuth();
  const [promos, setPromos] = useState<Promo[]>([]);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setPromos(await promoApi.list());
    } catch {
      setPromos([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function redeem(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = code.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setMessage(null);
    try {
      const result = await promoApi.redeem(trimmed);
      setMessage({
        kind: "ok",
        text: result.alreadyRedeemed
          ? `You already redeemed ${result.code} for ${formatMoney(Number(result.amount))}.`
          : `Code ${result.code} credited ${formatMoney(Number(result.amount))} to your demo wallet.`,
      });
      setCode("");
      await refresh();
      await load();
    } catch (error) {
      setMessage({ kind: "error", text: error instanceof Error ? error.message : "That code could not be redeemed." });
    } finally {
      setSubmitting(false);
    }
  }

  const demo = user?.wallets.find((wallet) => wallet.accountType === "DEMO");

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">Promotions</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">Demo wallet credits</h1>
          <p className="mt-1 text-sm text-muted">
            Redeem a code for virtual funds. Every credit is recorded in the double-entry ledger.
          </p>
        </div>
        <Badge variant="gold"><Gift className="mr-1 h-3 w-3" /> Simulation only</Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Ticket className="h-4 w-4 text-accent" /> Redeem a code</CardTitle>
          <CardDescription>One redemption per account and code. Deposit-only codes are disabled while the cashier is offline.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={redeem} className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              placeholder="ENTER CODE"
              autoComplete="off"
              className="h-11 w-full rounded-xl border border-line bg-bg px-3 font-mono text-sm tracking-wider text-ink outline-none focus:border-accent/60 sm:max-w-xs"
            />
            <Button type="submit" disabled={submitting || !code.trim()}>
              {submitting ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Trophy className="mr-1 h-4 w-4" />}
              Redeem
            </Button>
            <span className="text-xs text-muted">
              Demo balance: <span className="tabular font-medium text-ink">{formatMoney(Number(demo?.balance ?? 0))}</span>
            </span>
          </form>
          {message && (
            <p className={`mt-3 rounded-xl border px-3 py-2 text-xs ${message.kind === "ok" ? "border-up/25 bg-up/5 text-up" : "border-down/25 bg-down/5 text-down"}`}>
              {message.text}
            </p>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {loading && <p className="text-sm text-muted">Loading codes...</p>}
        {!loading && promos.length === 0 && <p className="text-sm text-muted">No active promotions right now.</p>}
        {promos.map((promo) => {
          const style = describePromo(promo);
          const usesLeft = promo.maxUses != null ? Math.max(0, promo.maxUses - promo.usedCount) : null;
          return (
            <Card key={promo.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="font-mono text-base">{promo.code}</CardTitle>
                  <Badge>{style.label}</Badge>
                </div>
                <CardDescription>
                  {promo.type === "WALLET_CREDIT"
                    ? `${formatMoney(Number(promo.value))} added to the demo wallet.`
                    : "Applies to a sandbox deposit, which is not enabled yet."}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-xs text-muted">
                <div className="flex items-center justify-between">
                  <span>Uses left</span>
                  <span className="tabular text-ink">{usesLeft != null ? usesLeft : "Unlimited"}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Expires</span>
                  <span>{promo.expiresAt ? new Date(promo.expiresAt).toLocaleDateString() : "No expiry"}</span>
                </div>
                <Link href={`/${locale}/loyalty`} className="inline-flex items-center gap-1 pt-1 text-accent">
                  Loyalty &amp; rakeback <ArrowRight className="h-3 w-3" />
                </Link>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="rounded-2xl border border-white/10 bg-panel p-5 text-xs leading-relaxed text-muted">
        <p className="flex items-center gap-2 font-semibold text-ink"><Gift className="h-4 w-4 text-gold" /> Promotion terms</p>
        <p className="mt-2">
          Codes are demo-only credits. They cannot be withdrawn, exchanged for real money or combined with
          other offers. Deposit bonuses are disabled until the cashier and payment providers are enabled.
          Referral rewards and affiliate commissions are separate programmes.
        </p>
      </div>
    </div>
  );
}