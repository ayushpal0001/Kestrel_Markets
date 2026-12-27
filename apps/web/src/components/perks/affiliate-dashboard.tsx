"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, BadgeDollarSign, Link2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoney } from "@/lib/format";
import { affiliateApi, type AffiliateSnapshot } from "@/lib/perks";

function Status({ status }: { status: string }) {
  if (status === "PAID") return <Badge variant="green">Paid</Badge>;
  if (status === "PENDING") return <Badge>Pending</Badge>;
  return <Badge>{status}</Badge>;
}

export function AffiliateDashboard() {
  const pathname = usePathname();
  const locale = pathname?.split("/")[1] || "en";
  const [data, setData] = useState<AffiliateSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await affiliateApi.me());
      setError("");
    } catch {
      setError("Could not load your affiliate commissions. Refresh the page to try again.");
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
        <div className="h-8 w-64 animate-pulse rounded-lg bg-white/5" />
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="h-28 animate-pulse rounded-2xl bg-white/5" />
          <div className="h-28 animate-pulse rounded-2xl bg-white/5" />
          <div className="h-28 animate-pulse rounded-2xl bg-white/5" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-white/10 bg-panel p-6">
        <p className="text-sm text-ink">{error || "Your affiliate commissions are unavailable."}</p>
        <Button variant="secondary" className="mt-4" onClick={() => void load()}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">Affiliate</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">Commissions from referred users</h1>
          <p className="mt-1 text-sm text-muted">
            {data.commissionRate} of referred users&apos; net revenue, accrued daily in the simulation.
          </p>
        </div>
        <Badge variant="gold"><BadgeDollarSign className="mr-1 h-3 w-3" /> Demo payouts</Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2"><CardDescription>Pending</CardDescription></CardHeader>
          <CardContent><p className="text-2xl font-semibold tabular text-ink">{formatMoney(Number(data.pending))}</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardDescription>Paid</CardDescription></CardHeader>
          <CardContent><p className="text-2xl font-semibold tabular text-up">{formatMoney(Number(data.paid))}</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardDescription>Total earned</CardDescription></CardHeader>
          <CardContent><p className="text-2xl font-semibold tabular text-ink">{formatMoney(Number(data.total))}</p></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Link2 className="h-4 w-4 text-accent" /> Commission history</CardTitle>
          <CardDescription>One commission per referee per day, based on that referee&apos;s net revenue.</CardDescription>
        </CardHeader>
        <CardContent>
          {data.items.length === 0 ? (
            <p className="text-sm text-muted">
              No commissions yet. Share your referral code; when a referee generates net revenue, a commission appears here.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="text-[11px] uppercase tracking-wide text-muted">
                  <tr>
                    <th className="pb-2 font-medium">Referee</th>
                    <th className="pb-2 font-medium">Period</th>
                    <th className="pb-2 font-medium">Amount</th>
                    <th className="pb-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5">
                        <p className="font-medium text-ink">{item.refereeId ? `…${item.refereeId.slice(-6)}` : "Unknown referee"}</p>
                        <p className="text-xs text-muted">Code {item.referralCodeId.slice(-6)}</p>
                      </td>
                      <td className="py-2.5 text-muted">{new Date(item.periodStart).toLocaleDateString()}</td>
                      <td className="py-2.5 tabular font-medium text-up">{formatMoney(Number(item.amount))}</td>
                      <td className="py-2.5"><Status status={item.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-panel p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold text-ink"><ShieldCheck className="h-4 w-4 text-gold" /> Payout policy</p>
          <p className="mt-1 text-xs text-muted">
            Commissions accrue daily and are paid when the platform runs its payout cycle. In this demo, admins can
            mark pending commissions paid and credit the affiliate wallet. The $5 referral sign-up reward is separate.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/${locale}/refer`}><Button variant="secondary">Referral dashboard <ArrowRight className="ml-1 h-4 w-4" /></Button></Link>
          <Link href={`/${locale}/loyalty`}><Button>My loyalty</Button></Link>
        </div>
      </div>
    </div>
  );
}