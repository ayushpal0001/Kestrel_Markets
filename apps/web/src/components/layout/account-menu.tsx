"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Landmark, RotateCcw, Shield, Sparkles, Wallet, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { authApi } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { CURRENCIES, formatSimulated, simulatedUnits } from "@/lib/rates";
import { cn } from "@/lib/utils";

export function AccountMenu({ locale }: { locale: string }) {
  const { user, refresh, logout } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [currency, setCurrency] = useState("USD");
  const [showFiat, setShowFiat] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!user) return null;

  const demo = user.wallets.find((wallet) => wallet.accountType === "DEMO");
  const live = user.wallets.find((wallet) => wallet.accountType === "LIVE");
  const usdBalance = Number(demo?.balance ?? 0);
  const displayed = showFiat || currency === "USD" ? usdBalance : simulatedUnits(usdBalance, currency);
  const displayedText = showFiat || currency === "USD" ? formatMoney(displayed) : formatSimulated(displayed, currency);
  const fiatText = showFiat ? "" : `≈ ${formatMoney(usdBalance)} USD`;

  async function refill() {
    setBusy(true);
    setNotice("");
    try {
      const idempotencyKey =
        typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
      await authApi.refill(idempotencyKey);
      await refresh();
      setNotice("Simulation balance credited. This is virtual funds only.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Refill failed";
      setNotice(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label="Account and balance menu"
        className="flex items-center gap-2 rounded-xl border border-line bg-panel2 py-1.5 pl-1.5 pr-2 transition-colors hover:border-primary/40 hover:bg-elevated"
      >
        <span className="grid h-7 w-7 place-items-center rounded-full bg-primary/20 text-xs font-semibold text-primary-light">
          {user.name.charAt(0).toUpperCase()}
        </span>
        <span className="hidden text-left sm:block">
          <span className="block text-xs font-semibold leading-none text-ink">{user.name.split(" ")[0]}</span>
          <span className="mt-0.5 block font-mono text-[10px] leading-tight text-muted">{displayedText}</span>
        </span>
        <ChevronDown className="hidden h-3.5 w-3.5 text-muted sm:block" />
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-line bg-panel shadow-glow">
          <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-ink">{user.name}</p>
              <p className="mt-0.5 text-xs text-muted">{user.email}</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close account menu" className="rounded-lg p-1 text-muted hover:bg-white/5 hover:text-ink">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="border-b border-line px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] uppercase tracking-[0.14em] text-muted">Demo balance</p>
              <span className="inline-flex items-center gap-1 rounded-full border border-gold/25 bg-gold/10 px-2 py-0.5 text-[10px] font-semibold text-gold">
                <Sparkles className="h-3 w-3" /> SIM
              </span>
            </div>
            <p className="mt-1 font-mono text-xl tabular text-ink">{displayedText}</p>
            <p className="mt-0.5 text-[11px] text-muted">
              {fiatText || "Virtual Play USD · simulated prices"}
            </p>
          </div>

          <div className="border-b border-line px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-muted">Currency</p>
              <button
                type="button"
                onClick={() => setShowFiat((value) => !value)}
                aria-pressed={showFiat}
                className="rounded-lg border border-line bg-bg/60 px-2 py-1 text-[10px] font-medium text-muted hover:text-ink"
              >
                {showFiat ? "Fiat value" : "Coin units"}
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              {CURRENCIES.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setCurrency(code)}
                  aria-pressed={currency === code}
                  className={cn(
                    "rounded-lg border px-2 py-1 font-mono text-[10px] transition-colors",
                    currency === code ? "border-primary/50 bg-primary/15 text-primary-light" : "border-line bg-bg/40 text-muted hover:text-ink",
                  )}
                >
                  {code}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-muted">
              Simulated rates only. Crypto amounts are display equivalents, not on-chain balances.
            </p>
          </div>

          <div className="px-2 py-2">
            <button
              type="button"
              onClick={() => void refill()}
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gold px-3 py-2 text-xs font-semibold text-slate-950 transition-opacity disabled:opacity-60"
            >
              <RotateCcw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
              {busy ? "Refilling…" : "Refill simulation +1,000"}
            </button>
            <p className="mt-1.5 text-center text-[10px] text-muted">Rate-limited: one refill per 10 minutes, 5 per day.</p>
            {notice && <p className="mt-2 rounded-lg bg-elevated px-2 py-1.5 text-[11px] text-ink">{notice}</p>}
          </div>

          <div className="max-h-[20rem] overflow-y-auto border-t border-line p-1.5">
            <MenuLink href={`/${locale}/account`} icon={<Landmark className="h-4 w-4" />}>
              Demo overview
            </MenuLink>
            <MenuLink href={`/${locale}/account/wallet`} icon={<Wallet className="h-4 w-4" />}>
              Wallet & ledger
            </MenuLink>
            <MenuLink href={`/${locale}/account/settings`} icon={<Shield className="h-4 w-4" />}>
              Settings
            </MenuLink>
            <MenuLink href={`/${locale}/account/security`} icon={<Shield className="h-4 w-4" />}>
              Security & 2FA
            </MenuLink>
            <MenuLink href={`/${locale}/deposits`} icon={<Landmark className="h-4 w-4" />}>
              Deposits & withdrawals
            </MenuLink>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                void logout().then(() => router.push(`/${locale}`));
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-loss transition-colors hover:bg-loss/10"
            >
              Log out
            </button>
          </div>

          <div className="border-t border-line px-4 py-2 text-[10px] text-muted">
            Live balance: {formatMoney(Number(live?.balance ?? 0))} · Real money disabled
          </div>
        </div>
      )}
    </div>
  );
}

function MenuLink({ href, icon, children }: { href: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Link href={href} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink transition-colors hover:bg-white/5">
      {icon}
      {children}
    </Link>
  );
}