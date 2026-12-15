import type { ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, Headset, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function ContentPage({
  locale,
  eyebrow,
  title,
  intro,
  children,
  backHref = "/",
}: {
  locale: string;
  eyebrow: string;
  title: ReactNode;
  intro: ReactNode;
  children: ReactNode;
  backHref?: string;
}) {
  return (
    <div className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6 lg:py-14">
      <Link href={`/${locale}${backHref === "/" ? "" : backHref}`} className="inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" /> Back
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_320px]">
        <div>
          <Badge>{eyebrow}</Badge>
          <h1 className="mt-4 max-w-3xl text-balance text-3xl font-semibold tracking-tight text-ink sm:text-4xl lg:text-5xl">{title}</h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">{intro}</p>
          <div className="mt-8 space-y-8">{children}</div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:h-fit">
          <div className="rounded-2xl border border-line bg-panel p-5">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
              <Headset className="h-4 w-4 text-accent" /> Need a hand?
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted">Search the help center or open a ticket. Support is available for account and platform questions.</p>
            <Link href={`/${locale}/help`} className="mt-3 inline-flex text-xs font-medium text-accent hover:text-blue-400">
              Visit the help center
            </Link>
          </div>
          <div className="rounded-2xl border border-gold/25 bg-gold/5 p-5">
            <p className="flex items-center gap-2 text-xs font-semibold text-gold">
              <AlertTriangle className="h-4 w-4" /> Simulation notice
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              This environment uses virtual funds and simulated prices. Real-money trading is disabled pending licensing and providers.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-panel p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Good to know</p>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-muted">
              <li className="flex gap-2"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-up" /> Server-side settlement and audit trail.</li>
              <li className="flex gap-2"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-up" /> Deposit, loss and session limits available.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}