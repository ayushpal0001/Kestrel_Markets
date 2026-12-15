import type { Metadata } from "next";
import { ContentPage } from "@/components/content/content-page";

export const metadata: Metadata = {
  title: "Deposits & withdrawals",
  description: "How sandbox deposits, promotions and withdrawals work in the Kestrel simulation.",
};

export default function DepositsPage() {
  return (
    <ContentPage
      locale="en"
      eyebrow="Cashier"
      title="Deposits & withdrawals"
      intro="This build uses a sandbox payment provider. Every deposit is virtual, every withdrawal is simulated, and no real funds move. The flow below shows how a future real-money cashier will work."
    >
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Card", "Sandbox card fields", "Instant simulation"],
          ["Bank transfer", "Sandbox reference", "Processing simulation"],
          ["Crypto (USDT)", "Sandbox address", "Manual confirmation simulation"],
          ["Local methods", "UPI / Pawal sandbox", "Instant simulation"],
        ].map(([method, detail, note]) => (
          <div key={method} className="rounded-2xl border border-line bg-panel p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink">{method}</h3>
              <span className="rounded-full bg-gold/10 px-2 py-0.5 text-[10px] font-medium text-gold">Sandbox</span>
            </div>
            <p className="mt-2 text-xs text-muted">{detail}</p>
            <p className="mt-3 text-[11px] text-muted">{note}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-line bg-panel p-6">
        <h2 className="text-lg font-semibold text-ink">A deposit, step by step</h2>
        <ol className="mt-3 space-y-3 text-sm text-muted">
          <li className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent/15 text-[11px] font-semibold text-accent">1</span> Choose a method, amount and optional promo code.</li>
          <li className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent/15 text-[11px] font-semibold text-accent">2</span> Review the sandbox confirmation. No real card or wallet data is collected in this environment.</li>
          <li className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent/15 text-[11px] font-semibold text-accent">3</span> The sandbox provider confirms, a double-entry ledger entry is written, and the wallet balance updates.</li>
        </ol>
        <p className="mt-3 text-xs text-muted">Promo codes are validated against minimum deposit, expiry and usage limits before credit.</p>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-line bg-panel p-6">
          <h2 className="text-lg font-semibold text-ink">Withdrawal pipeline</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><span className="font-medium text-ink">Requested</span> — you submit a withdrawal and the method details.</li>
            <li><span className="font-medium text-ink">Processing</span> — compliance and finance review KYC and available balance.</li>
            <li><span className="font-medium text-ink">Paid</span> — the sandbox provider confirms the simulated payout.</li>
            <li><span className="font-medium text-ink">Rejected</span> — a reason is shown and funds remain in the wallet.</li>
          </ul>
          <p className="mt-3 text-xs text-muted">KYC is required before a real withdrawal. Demo withdrawals are allowed without documents because no real funds are involved.</p>
        </div>
        <div className="rounded-2xl border border-gold/25 bg-gold/5 p-6">
          <h2 className="text-lg font-semibold text-ink">Money movement</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Every balance change is written to a double-entry ledger with a reference and a resulting balance. Withdrawal fees, promos and adjustments are recorded with the same auditability as trades.
          </p>
          <p className="mt-3 text-xs text-muted">Real-money mode is disabled by a feature flag until licensing, providers and legal review are complete.</p>
        </div>
      </section>
    </ContentPage>
  );
}