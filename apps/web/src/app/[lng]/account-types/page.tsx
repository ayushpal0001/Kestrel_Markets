import type { Metadata } from "next";
import { ContentPage } from "@/components/content/content-page";

export const metadata: Metadata = {
  title: "Account types",
  description: "Compare Standard, Pro and VIP account types and how tier benefits work.",
};

export default function AccountTypesPage() {
  return (
    <ContentPage
      locale="en"
      eyebrow="Accounts"
      title="Account types"
      intro="Kestrel uses three illustrative tiers for future real-money accounts. In this build every account is a demo account with the same virtual environment, and real-money transfers are disabled."
    >
      <section className="grid gap-4 lg:grid-cols-3">
        {[
          {
            name: "Standard",
            price: "$0",
            note: "New practice accounts",
            features: ["One demo account with $10,000", "All 46 simulated markets", "Standard payout schedule", "Email support", "1 active session"],
          },
          {
            name: "Pro",
            price: "$0",
            note: "Serious practice",
            features: ["Everything in Standard", "Higher demo stake ceiling", "Priority support queue", "Advanced dashboards and exports", "Up to 3 sessions"],
            highlight: true,
          },
          {
            name: "VIP",
            price: "$0",
            note: "Deep practice",
            features: ["Everything in Pro", "Highest practice limits", "Dedicated human onboarding", "Private tournament events", "Custom reporting"],
          },
        ].map((tier) => (
          <div key={tier.name} className={`rounded-2xl border p-6 ${tier.highlight ? "border-accent/40 bg-accent/5" : "border-line bg-panel"}`}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-ink">{tier.name}</h2>
              {tier.highlight && <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent">Popular</span>}
            </div>
            <p className="mt-1 text-xs text-muted">{tier.note}</p>
            <p className="mt-4 text-3xl font-semibold text-ink">{tier.price}</p>
            <ul className="mt-4 space-y-2 text-sm text-muted">
              {tier.features.map((feature) => (
                <li key={feature} className="flex gap-2"><span className="text-up">+</span>{feature}</li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-line bg-panel p-6">
        <h2 className="text-lg font-semibold text-ink">How tiers are earned</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          In a future real-money product, tiers would be based on cumulative deposits, activity and compliance status. Benefits would include stake ceilings, support priority, tournament access and reporting. Demo accounts are not tier-gated in this build.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            ["Standard", "Starting tier for all new accounts."],
            ["Pro", "Reached after demonstrated deposit volume and a clean compliance review."],
            ["VIP", "Highest tier with enhanced limits and dedicated onboarding."],
          ].map(([name, description]) => (
            <div key={name} className="rounded-xl border border-line bg-bg/40 p-4">
              <p className="text-sm font-semibold text-ink">{name}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">{description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          ["Same engine", "Every tier uses the same server-side order and settlement logic."],
          ["Same risk controls", "Limits, cool-off and self-exclusion are available regardless of tier."],
          ["Differentiated support", "Tier affects response priority and convenience, not the fairness of settlement."],
        ].map(([title, body]) => (
          <div key={title} className="rounded-2xl border border-line bg-panel p-5">
            <h3 className="text-sm font-semibold text-ink">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-gold/25 bg-gold/5 p-6">
        <h2 className="text-lg font-semibold text-ink">Important</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Tier names and benefits are illustrative. Real-money accounts would require identity verification, payment verification, and compliance approval. No tier changes the fact that short-term trading can lose your entire stake.
        </p>
      </section>
    </ContentPage>
  );
}