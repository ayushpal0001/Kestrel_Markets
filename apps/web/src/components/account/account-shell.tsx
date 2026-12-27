"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { BadgeDollarSign, Gift, LayoutDashboard, LogOut, Menu, Settings, Shield, Ticket, Trophy, Wallet } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { formatMoney } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const items = [
  { href: "account", label: "Overview", icon: LayoutDashboard },
  { href: "refer", label: "Refer & earn", icon: Gift },
  { href: "loyalty", label: "Loyalty", icon: Trophy },
  { href: "promotions", label: "Promotions", icon: Ticket },
  { href: "affiliate/dashboard", label: "Affiliate commissions", icon: BadgeDollarSign },
  { href: "account/settings", label: "Settings", icon: Settings },
  { href: "account/security", label: "Security", icon: Shield },
  { href: "account/sessions", label: "Devices & sessions", icon: Wallet },
];

export function AccountShell({ children }: { children: ReactNode }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const locale = pathname?.startsWith("/ar") ? "ar" : "en";

  useEffect(() => {
    if (!loading && !user) router.replace(`/${locale}/login`);
  }, [loading, user, router, locale]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1400px] space-y-4 px-4 py-8 sm:px-6">
        <Skeleton className="h-24 w-full" />
        <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-80 w-full" />
        </div>
      </div>
    );
  }

  if (!user) return null;

  const demo = user.wallets.find((wallet) => wallet.accountType === "DEMO");

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-panel p-4">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent/15 text-sm font-semibold text-blue-200">
            {user.name.charAt(0).toUpperCase()}
          </span>
          <div>
            <p className="text-sm font-semibold text-ink">{user.name}</p>
            <p className="text-xs text-muted">{user.email} · {user.tier} tier · KYC: {user.kycStatus}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-xl border border-line bg-bg/60 px-3 py-2 text-right">
            <p className="text-[10px] uppercase tracking-wide text-muted">Demo balance</p>
            <p className="tabular text-sm font-semibold text-ink">{formatMoney(demo?.balance ?? 0)}</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void logout().then(() => router.push(`/${locale}`))}
          >
            <LogOut className="h-4 w-4" /> Log out
          </Button>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[220px_1fr]">
        <aside className="lg:sticky lg:top-24 lg:h-fit">
          <div className="flex gap-1 overflow-x-auto lg:flex-col">
            {items.map((item) => {
              const active = pathname?.includes(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={`/${locale}/${item.href}`}
                  className={`flex items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm transition-colors ${
                    active ? "bg-accent/15 text-ink" : "text-muted hover:bg-white/5 hover:text-ink"
                  }`}
                >
                  <Icon className="h-4 w-4" /> {item.label}
                </Link>
              );
            })}
          </div>
          <div className="mt-4 hidden rounded-2xl border border-gold/20 bg-gold/5 p-4 text-xs leading-relaxed text-muted lg:block">
            <p className="flex items-center gap-1.5 font-semibold text-gold"><Menu className="h-3.5 w-3.5" /> Demo environment</p>
            <p className="mt-1">Funds are virtual. Real-money trading is disabled by a feature flag.</p>
          </div>
        </aside>

        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}