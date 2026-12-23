"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  BarChart3,
  Crown,
  GraduationCap,
  Gift,
  LayoutGrid,
  LogOut,
  Menu,
  PanelRightOpen,
  Search,
  Shield,
  Sparkles,
  Trophy,
  UserRound,
  X,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { useAuth } from "@/lib/auth";
import { getDictionary } from "@/lib/dictionary";
import { AccountMenu } from "./account-menu";
import { NotificationsMenu } from "./notifications-menu";
import { ProgressWidget } from "@/components/progress/progress-widget";

const products = [
  { href: "/markets", label: "Markets", icon: BarChart3 },
  { href: "/sports", label: "Sports", icon: Trophy },
  { href: "/casino", label: "Casino", icon: LayoutGrid },
];

const moreItems = [
  { href: "/progress", label: "Momentum", icon: Sparkles },
  { href: "/account-types", label: "Account types", icon: UserRound },
  { href: "/education", label: "Education", icon: GraduationCap },
  { href: "/tournaments", label: "Tournaments", icon: Trophy },
  { href: "/affiliate", label: "Affiliate", icon: Crown },
  { href: "/refer", label: "Refer & earn", icon: Gift },
  { href: "/help", label: "Help", icon: Shield },
];

export function SiteHeader({
  locale,
  onOpenCommand,
  onOpenDrawer,
}: {
  locale: string;
  onOpenCommand: () => void;
  onOpenDrawer: (tab: "chat" | "live" | "slip") => void;
}) {
  const { user, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const dict = getDictionary(locale);

  const hrefFor = (suffix: string) => {
    const path = suffix.replace(/^\//, "");
    return path ? `/${locale}/${path}` : `/${locale}`;
  };
  const activeProduct = (suffix: string) =>
    pathname?.includes(suffix) || (suffix === "/markets" && pathname === `/${locale}`);

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-bg/90 backdrop-blur-xl">
      <div className="border-b border-white/5 bg-primary/10">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-1.5 text-[11px] text-muted sm:px-6">
          <p className="flex items-center gap-2">
            <span className="rounded bg-gold/15 px-1.5 py-0.5 font-semibold uppercase tracking-[0.14em] text-gold">
              Simulation mode
            </span>
            <span className="hidden sm:inline">Virtual funds · simulated prices · real-money trading disabled</span>
          </p>
          <Link href={hrefFor("risk")} className="text-muted underline-offset-2 hover:text-ink hover:underline">
            Risk disclosure
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-[1600px] px-4 sm:px-6">
        <div className="flex h-16 items-center gap-3">
          <Link href={hrefFor("")} aria-label="Kestrel Markets home" className="shrink-0 rounded-lg">
            <Logo />
          </Link>

          <nav aria-label="Products" className="hidden items-center gap-0.5 xl:flex">
            {products.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={hrefFor(item.href === "/assets" ? "assets" : item.href.replace(/^\//, ""))}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm transition-colors ${
                    activeProduct(item.href) ? "bg-elevated text-ink" : "text-muted hover:bg-white/5 hover:text-ink"
                  }`}
                >
                  <Icon className="h-4 w-4" /> {item.label}
                </Link>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onOpenCommand}
            className="hidden h-9 max-w-md flex-1 items-center gap-2 rounded-xl border border-line bg-panel2 px-3 text-left text-xs text-muted transition-colors hover:border-primary/40 md:flex"
            aria-label="Search markets, assets and pages"
          >
            <Search className="h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate">Search markets, assets, pages…</span>
            <kbd className="rounded border border-line bg-bg px-1.5 py-0.5 font-mono text-[10px] text-muted">⌘K</kbd>
          </button>

          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            {user ? (
              <>
                <ProgressWidget href={hrefFor("progress")} />
                <AccountMenu locale={locale} />
              </>
            ) : (
              <div className="hidden items-center gap-1 sm:flex">
                <Link href={hrefFor("login")} className="rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:text-ink">
                  {dict.common.login}
                </Link>
                <Link href={hrefFor("signup")}>
                  <Button size="sm">{dict.common.signUp}</Button>
                </Link>
              </div>
            )}

            <NotificationsMenu locale={locale} />

            <button
              type="button"
              onClick={() => onOpenDrawer("chat")}
              aria-label="Open workspace drawer"
              className="hidden h-9 w-9 place-items-center rounded-xl border border-line bg-panel2 text-muted transition-colors hover:border-white/20 hover:text-ink lg:grid"
            >
              <PanelRightOpen className="h-4 w-4" />
            </button>

            <button
              type="button"
              className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-panel2 text-ink lg:hidden"
              aria-label="Toggle menu"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((value) => !value)}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav className="flex flex-col gap-1 border-t border-line py-4 lg:hidden" aria-label="Mobile navigation">
            <div className="grid grid-cols-3 gap-2 pb-3">
              {products.map((item) => (
                <Link
                  key={item.href}
                  href={hrefFor(item.href === "/assets" ? "assets" : item.href.replace(/^\//, ""))}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-line bg-panel2 px-3 py-2.5 text-sm text-ink"
                >
                  <item.icon className="h-4 w-4" /> {item.label}
                </Link>
              ))}
            </div>

            {moreItems.map((item) => (
              <Link
                key={item.href}
                href={hrefFor(item.href)}
                className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-muted hover:bg-white/5 hover:text-ink"
                onClick={() => setMobileOpen(false)}
              >
                <item.icon className="h-4 w-4" /> {item.label}
              </Link>
            ))}

            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenDrawer("chat");
              }}
              className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-muted hover:bg-white/5 hover:text-ink"
            >
              <PanelRightOpen className="h-4 w-4" /> Workspace (chat / live bets / slip)
            </button>

            <div className="mt-2 flex items-center gap-2 border-t border-line pt-4">
              {user ? (
                <>
                  <Link
                    href={hrefFor("account")}
                    className="flex-1 rounded-xl border border-line bg-panel2 px-3 py-2.5 text-center text-sm text-ink"
                    onClick={() => setMobileOpen(false)}
                  >
                    Dashboard
                  </Link>
                  <button
                    type="button"
                    className="flex-1 rounded-xl border border-loss/30 bg-loss/10 px-3 py-2.5 text-center text-sm text-loss"
                    onClick={() => {
                      setMobileOpen(false);
                      void logout().then(() => router.push(hrefFor("")));
                    }}
                  >
                    <LogOut className="mr-1 inline h-4 w-4" /> {dict.common.logout}
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href={hrefFor("login")}
                    className="flex-1 rounded-xl border border-line bg-panel2 px-3 py-2.5 text-center text-sm text-ink"
                    onClick={() => setMobileOpen(false)}
                  >
                    {dict.common.login}
                  </Link>
                  <Link href={hrefFor("signup")} onClick={() => setMobileOpen(false)}>
                    <Button>{dict.common.signUp}</Button>
                  </Link>
                </>
              )}
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}

