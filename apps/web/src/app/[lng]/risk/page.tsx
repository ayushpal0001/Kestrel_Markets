import type { Metadata } from "next";
import { ContentPage } from "@/components/content/content-page";

export const metadata: Metadata = {
  title: "Risk Disclosure",
  description: "High-risk disclosure for short-term trading and the Kestrel simulation environment.",
};

export default function RiskPage() {
  return (
    <ContentPage
      locale="en"
      eyebrow="Risk"
      title="Risk Disclosure"
      intro="Short-term trading is high risk. You can lose your entire stake. Read this page before using the terminal."
    >
      <section className="rounded-2xl border border-down/30 bg-down/5 p-6">
        <h2 className="text-lg font-semibold text-ink">You can lose your entire stake</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          A trade is a bet on whether the settlement price will be higher or lower than the locked entry price at expiry. A losing trade costs the full stake. There is no guarantee of profit, and repeated losses can exceed any single trade. Only risk funds you can afford to lose.
        </p>
      </section>

      <section className="rounded-2xl border border-line bg-panel p-6">
        <h2 className="text-lg font-semibold text-ink">What is not guaranteed</h2>
        <ul className="mt-3 space-y-2 text-sm leading-relaxed text-muted">
          <li>No payout is guaranteed. Payout percentages depend on the asset, expiry and configuration.</li>
          <li>Payout percentages can change and do not predict future results.</li>
          <li>Simulated results are not a forecast of real market or real-money results.</li>
          <li>OTC and off-hours markets may behave differently from exchange-priced markets.</li>
          <li>The simulator is a model, not a live market feed.</li>
        </ul>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          ["Stake", "You lose the full stake on a losing trade. A tie refunds the stake."],
          ["Payout", "A winning trade returns stake plus the fixed payout percentage."],
          ["Exposure", "Multiple concurrent trades can multiply exposure across markets."],
        ].map(([title, body]) => (
          <div key={title} className="rounded-2xl border border-line bg-panel p-5">
            <h3 className="text-sm font-semibold text-ink">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-line bg-panel p-6">
        <h2 className="text-lg font-semibold text-ink">Responsible trading</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Set deposit and loss limits where available, take breaks, and use cool-off or self-exclusion if trading stops being controlled. Do not trade while impaired or under pressure. If you are concerned about your gambling or trading behaviour, seek support from a local professional service or helpline.
        </p>
      </section>

      <section className="rounded-2xl border border-gold/25 bg-gold/5 p-6">
        <h2 className="text-lg font-semibold text-ink">Simulation notice</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          This environment uses virtual funds and simulated prices. Real-money trading is disabled pending licensing, payment providers and legal review. Nothing here is investment advice or a recommendation.
        </p>
      </section>
    </ContentPage>
  );
}