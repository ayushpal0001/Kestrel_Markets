"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Check, Copy, Gift, LogIn, RefreshCw, Share2, Users } from "lucide-react";
import { Art } from "@/components/ui/art";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { referralApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatMoney } from "@/lib/format";
import type { ReferralDashboard as ReferralDashboardData, ReferralRewardStatus } from "@/lib/types";

function statusMeta(status: ReferralRewardStatus) {
  if (status === "CREDITED") {
    return { label: "Reward credited", className: "border-up/30 bg-up/10 text-up" };
  }
  if (status === "FAILED") {
    return { label: "Reward not credited", className: "border-down/30 bg-down/10 text-down" };
  }
  return { label: "Waiting for first settled trade", className: "border-gold/30 bg-gold/10 text-gold" };
}

export function ReferralDashboard() {
  const { user, loading: authLoading } = useAuth();
  const params = useParams<{ lng: string }>();
  const locale = params?.lng ?? "en";
  const [data, setData] = useState<ReferralDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      setData(await referralApi.me());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load your referrals.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    if (data && typeof window !== "undefined") {
      setLink(`${window.location.origin}/${locale}/signup?ref=${data.code}`);
    }
  }, [data, locale]);

  const copyLink = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = link;
      textarea.className = "fixed -left-[9999px] top-0 opacity-0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const share = async () => {
    if (!link) return;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Kestrel Markets", text: "Practice trading with a demo wallet. Join with my referral link.", url: link });
        return;
      } catch {
        // Fall through to copying the link.
      }
    }
    await copyLink();
  };

  if (authLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!user) {
    return (
      <Card className="overflow-hidden">
        <CardContent className="grid gap-6 p-6 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            <CardTitle className="text-xl">Log in to get your referral code</CardTitle>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Your code and referral rewards are saved to your account. Demo rewards are virtual and cannot be withdrawn.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={`/${locale}/login`}>
                <Button><LogIn className="h-4 w-4" /> Log in</Button>
              </Link>
              <Link href={`/${locale}/signup`}>
                <Button variant="secondary">Create a demo account</Button>
              </Link>
            </div>
          </div>
          <div className="grid h-40 w-40 place-items-center rounded-2xl border border-line bg-bg/50">
            <Gift className="h-12 w-12 text-gold" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card>
        <CardContent className="space-y-3 p-6">
          <p className="text-sm font-semibold text-down">Could not load referrals</p>
          <p className="text-xs text-muted">{error}</p>
          <Button variant="secondary" size="sm" onClick={() => void load()}>
            <RefreshCw className="h-3.5 w-3.5" /> Try again
          </Button>
        </CardContent>
      </Card>
    );
  }

  const pending = data.rewards.filter((reward) => reward.status === "PENDING").length;
  const credited = data.rewards.filter((reward) => reward.status === "CREDITED").length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
        <Card className="overflow-hidden">
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Gift className="h-5 w-5 text-gold" /> Your referral code
                </CardTitle>
                <p className="mt-1 text-sm text-muted">Share it with a friend. When their first trade settles, you earn the demo reward.</p>
              </div>
              <span className="hidden rounded-full border border-gold/30 bg-gold/10 px-3 py-1 text-[11px] font-semibold text-gold sm:inline">
                Demo reward
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-xl border border-line bg-bg/60 px-4 py-3 font-mono text-xl font-semibold tracking-[0.16em] text-ink">
                {data.code}
              </span>
              <Button size="sm" onClick={() => void copyLink()}>
                {copied ? <><Check className="h-3.5 w-3.5" /> Copied</> : <><Copy className="h-3.5 w-3.5" /> Copy link</>}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => void share()}>
                <Share2 className="h-3.5 w-3.5" /> Share
              </Button>
              <Button size="sm" variant="ghost" onClick={() => void load()}>
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </Button>
            </div>
            <input
              readOnly
              value={link}
              onFocus={(event) => event.target.select()}
              aria-label="Referral link"
              className="h-10 w-full rounded-xl border border-line bg-bg/40 px-3 text-xs text-muted"
            />
            <p className="text-[11px] leading-relaxed text-muted">
              Link format: <span className="font-mono">/{locale}/signup?ref=YOURCODE</span>. The code is also accepted in the signup form.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Reward summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-muted"><Users className="h-4 w-4" /> Pending</span>
              <span className="font-semibold tabular text-ink">{pending}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-muted"><Check className="h-4 w-4 text-up" /> Credited</span>
              <span className="font-semibold tabular text-ink">{credited}</span>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
              <span className="font-semibold text-ink">Total credited</span>
              <span className="font-semibold tabular text-up">{formatMoney(data.totalCredited)}</span>
            </div>
            <p className="text-[11px] leading-relaxed text-muted">
              Each referred account can earn one referral reward. The reward is credited after the referee's first settled trade.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div>
            <CardTitle className="text-lg">Referrals</CardTitle>
            <p className="mt-1 text-sm text-muted">People who joined with your code and their reward status.</p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => void load()}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
        </CardHeader>
        <CardContent>
          {data.rewards.length === 0 ? (
            <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center">
              <div>
                <p className="text-sm font-medium text-ink">No referrals yet</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">
                  Share your link above. Your referee's reward stays pending until their first trade settles.
                </p>
              </div>
              <Art src="refer-illustration.svg" alt="A gift with a flying kite" className="mx-auto h-40 w-auto max-w-[280px]" />
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {data.rewards.map((reward) => {
                const meta = statusMeta(reward.status);
                return (
                  <li key={reward.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink">Referral · {reward.refereeRef}</p>
                      <p className="mt-1 text-[11px] text-muted">
                        Joined {new Date(reward.createdAt).toLocaleDateString()} · reward {formatMoney(reward.amount)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${meta.className}`}>{meta.label}</span>
                      <span className={`tabular text-sm font-semibold ${reward.status === "CREDITED" ? "text-up" : "text-ink"}`}>
                        {reward.status === "CREDITED" ? formatMoney(reward.amount) : "Pending"}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["1", "Share your link", "Post it where your friends can find it, or send it directly."],
          ["2", "They sign up", "They use your code or link and create a free demo account."],
          ["3", "First trade settles", "You earn the demo referral reward once their trade settles."],
        ].map(([step, title, body]) => (
          <div key={step} className="rounded-2xl border border-line bg-panel p-5">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-accent/15 text-xs font-semibold text-blue-200">{step}</span>
            <p className="mt-3 text-sm font-semibold text-ink">{title}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">{body}</p>
          </div>
        ))}
      </div>

      <p className="text-[11px] leading-relaxed text-muted">
        Demo only: referral rewards are virtual play credits in this simulation. They are not real money, cannot be withdrawn, and are subject to the site terms. Real-money referrals are disabled.
      </p>
      <Link href={`/${locale}/terminal`} className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline">
        Try the demo terminal <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}