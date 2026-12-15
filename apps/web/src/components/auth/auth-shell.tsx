import Link from "next/link";
import { AlertTriangle, Headset, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/brand/logo";

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-md items-center px-4 py-10 sm:px-6">
      <div className="w-full rounded-2xl border border-line bg-panel p-6 shadow-glow sm:p-8">
        <div className="flex items-center gap-3">
          <Logo />
        </div>
        <h1 className="mt-6 text-2xl font-semibold tracking-tight text-ink">{title}</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">{subtitle}</p>
        <div className="mt-6">{children}</div>
        {footer && <div className="mt-6 border-t border-line pt-5 text-xs leading-relaxed text-muted">{footer}</div>}
        <div className="mt-5 flex items-start gap-2 rounded-xl border border-gold/20 bg-gold/5 p-3 text-[11px] leading-relaxed text-muted">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
          <span>Simulation environment. All funds are virtual and prices are simulated. Real-money trading is disabled.</span>
        </div>
      </div>
    </div>
  );
}