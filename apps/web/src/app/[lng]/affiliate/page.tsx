import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ContentPage } from "@/components/content/content-page";

export const metadata: Metadata = {
  title: "Affiliate program",
  description: "How the Kestrel affiliate program works, commission tiers and honest disclosure.",
};

export default function AffiliatePage() {
  return (
    <ContentPage
      locale="en"
      eyebrow="Affiliate"
      title="Affiliate program"
      intro="The affiliate program is enabled in this build with a demo dashboard. Affiliates share a tracked referral link and earn commissions when referred users sign up and meet programme conditions."
    >
      <section className="flex flex-col gap-4 rounded-2xl border border-gold/25 bg-gold/5 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gold">Your dashboard</p>
          <p className="mt-1 text-sm leading-relaxed text-muted">Get your referral code, track signups and see demo reward status in one place.</p>
        </div>
        <Link href="/en/refer">
          <Button>Open Refer &amp; earn</Button>
        </Link>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          ["Share", "Publish your referral link in channels you follow and trust."],
          ["Track", "Clicks and signups are recorded against your referral code."],
          ["Earn", "Commissions are calculated from qualifying activity and paid per policy."],
        ].map(([step, body]) => (
          <div key={step} className="rounded-2xl border border-line bg-panel p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">{step}</p>
            <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-line bg-panel p-6">
        <h2 className="text-lg font-semibold text-ink">Commission structure (illustrative)</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-[11px] uppercase tracking-wide text-muted">
              <tr>
                <th className="pb-2 font-medium">Affiliate tier</th>
                <th className="pb-2 font-medium">Qualifying signups</th>
                <th className="pb-2 font-medium">Commission</th>
                <th className="pb-2 font-medium">Payout</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {[
                ["Starter", "0–99", "20% of net revenue", "Monthly"],
                ["Grower", "100–499", "25% of net revenue", "Monthly"],
                ["Partner", "500+", "30% of net revenue", "Monthly"],
              ].map(([tier, signups, rate, payout]) => (
                <tr key={tier}>
                  <td className="py-2.5 font-medium text-ink">{tier}</td>
                  <td className="py-2.5 text-muted">{signups}</td>
                  <td className="py-2.5 text-muted">{rate}</td>
                  <td className="py-2.5 text-muted">{payout}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted">These percentages are sample values for demonstration only. A real programme would define net revenue, exclusions, clawbacks, tax handling and payout timing in published terms.</p>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          ["No misleading claims", "Do not present simulated or speculative returns as guaranteed income."],
          ["Compliance first", "Follow advertising, privacy and financial-promotion rules in your jurisdiction."],
          ["Clear disclosure", "Tell audiences that affiliate links may earn commissions."],
        ].map(([title, body]) => (
          <div key={title} className="rounded-2xl border border-line bg-panel p-5">
            <h3 className="text-sm font-semibold text-ink">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-gold/25 bg-gold/5 p-6">
        <h2 className="text-lg font-semibold text-ink">Honest disclosure</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          There are no fake testimonials or “live winner” claims in this environment. All results shown are simulated or anonymised. Commission rules and programme terms would be reviewed by compliance before any real revenue is shared.
        </p>
      </section>
    </ContentPage>
  );
}