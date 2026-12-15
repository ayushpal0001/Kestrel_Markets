"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { BarChart3, LayoutDashboard, LogOut, Menu, Settings, Shield, Wallet, X } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { useAuth } from "@/lib/auth";
import { getDictionary } from "@/lib/dictionary";
import { formatMoney } from "@/lib/format";
import { LocaleSwitcher } from "./locale-switcher";
import { ThemeToggle } from "./theme-toggle";

const navItems = [
  { key: "nav.markets", href: "assets", label: "Markets" },
  { key: "nav.accountTypes", href: "account-types", label: "Account types" },
  { key: "nav.education", href: "education", label: "Education" },
  { key: "nav.tournaments", href: "tournaments", label: "Tournaments" },
  { key: "nav.affiliate", href: "affiliate", label: "Affiliate" },
  { key: "nav.help", href: "help", label: "Help" },
];

export function SiteHeader({ locale }: { locale: string }) {
  const { user, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const dict = getDictionary(locale);
  const demoBalance = user?.wallets.find((wallet) => wallet.accountType === "DEMO")?.balance;

  const linkFor = (suffix: string) => `/${locale}/${suffix}`;

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-bg/85 backdrop-blur-xl">
      <div className="border-b border-white/5 bg-accent/10">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-4 py-1.5 text-[11px] text-muted sm:px-6">
          <p className="flex items-center gap-2">
            <span className="rounded bg-gold/15 px-1.5 py-0.5 font-semibold uppercase tracking-[0.14em] text-gold">Simulation mode</span>
            <span className="hidden sm:inline">Virtual funds · simulated prices · real-money trading disabled</span>
          </p>
          <Link href={`/${locale}/risk`} className="text-muted underline-offset-2 hover:text-ink hover:underline">
            Risk disclosure
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-[1400px] px-4 sm:px-6">
        <div className="flex h-16 items-center justify-between gap-3">
          <div className="flex items-center gap-5">
            <Link href={`/${locale}`} aria-label="Kestrel Markets home" className="rounded-lg">
              <Logo />
            </Link>
            <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={linkFor(item.href)}
                  className="rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:bg-white/5 hover:text-ink"
                >
                  {dict[item.key] ?? item.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <LocaleSwitcher />
            <ThemeToggle />
            {user ? (
              <DropdownMenu
                align="end"
                button={
                  <button type="button" className="flex items-center gap-2 rounded-xl border border-line bg-panel2 py-1.5 pl-1.5 pr-2 transition-colors hover:border-white/20">
                    <span className="grid h-7 w-7 place-items-center rounded-full bg-accent/20 text-xs font-semibold text-blue-200">
                      {user.name.charAt(0).toUpperCase()}
                    </span>
                    <span className="hidden text-left sm:block">
                      <span className="block text-xs font-semibold leading-none text-ink">{user.name.split(" ")[0]}</span>
                      <span className="block text-[10px] leading-tight text-muted">Demo {formatMoney(demoBalance ?? 0)}</span>
                    </span>
                    <ChevronDownSmall />
                  </button>
                }
              >
                {(close) => (
                  <>
                    <MenuLink href={`/${locale}/account`} icon={<LayoutDashboard className="h-4 w-4" />} onClick={close}>
                      Dashboard
                    </MenuLink>
                    <MenuLink href={`/${locale}/account/settings`} icon={<Settings className="h-4 w-4" />} onClick={close}>
                      Settings
                    </MenuLink>
                    <MenuLink href={`/${locale}/account/security`} icon={<Shield className="h-4 w-4" />} onClick={close}>
                      Security
                    </MenuLink>
                    <MenuLink href={`/${locale}/account/sessions`} icon={<Wallet className="h-4 w-4" />} onClick={close}>
                      Devices & sessions
                    </MenuLink>
                    <div className="my-1 h-px bg-line" />
                    <button
                      type="button"
                      onClick={() => {
                        close();
                        void logout().then(() => router.push(`/${locale}`));
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-down transition-colors hover:bg-down/10"
                    >
                      <LogOut className="h-4 w-4" />
                      {dict.common.logout}
                    </button>
                  </>
                )}
              </DropdownMenu>
            ) : (
              <div className="hidden items-center gap-2 sm:flex">
                <Link href={linkFor("login")} className="rounded-xl px-3 py-2 text-sm text-muted transition-colors hover:text-ink">
                  {dict.common.login}
                </Link>
                <Link href={linkFor("signup")}>
                  <Button>{dict.common.signUp}</Button>
                </Link>
              </div>
            )}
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
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={linkFor(item.href)}
                className="rounded-lg px-3 py-2.5 text-sm text-muted hover:bg-white/5 hover:text-ink"
                onClick={() => setMobileOpen(false)}
              >
                {dict[item.key] ?? item.label}
              </Link>
            ))}
            <div className="mt-2 flex items-center gap-2 border-t border-line pt-4">
              {user ? (
                <>
                  <Link href={`/${locale}/account`} className="flex-1 rounded-xl border border-line bg-panel2 px-3 py-2.5 text-center text-sm text-ink">
                    Dashboard
                  </Link>
                  <button
                    type="button"
                    className="flex-1 rounded-xl border border-down/30 bg-down/10 px-3 py-2.5 text-center text-sm text-down"
                    onClick={() => {
                      setMobileOpen(false);
                      void logout().then(() => router.push(`/${locale}`));
                    }}
                  >
                    {dict.common.logout}
                  </button>
                </>
              ) : (
                <>
                  <Link href={linkFor("login")} className="flex-1 rounded-xl border border-line bg-panel2 px-3 py-2.5 text-center text-sm text-ink" onClick={() => setMobileOpen(false)}>
                    {dict.common.login}
                  </Link>
                  <Link href={linkFor("signup")} className="flex-1" onClick={() => setMobileOpen(false)}>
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

function ChevronDownSmall() {
  return (
    <svg viewBox="0 0 16 16" fill="none" className="hidden h-3.5 w-3.5 text-muted sm:block" aria-hidden="true">
      <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function MenuLink({ href, icon, children, onClick }: { href: string; icon: ReactNode; children: React.ReactNode; onClick: () => void }) {
  return (
    <Link href={href} onClick={onClick} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink transition-colors hover:bg-white/5">
      {icon}
      {children}
    </Link>
  );
}