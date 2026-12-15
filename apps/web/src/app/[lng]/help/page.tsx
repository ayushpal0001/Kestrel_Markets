import type { Metadata } from "next";
import { AccordionItem } from "@/components/ui/accordion";
import { ContentPage } from "@/components/content/content-page";

export const metadata: Metadata = {
  title: "Help Center",
  description: "Searchable help articles, FAQ and support tickets for Kestrel Markets.",
};

export default function HelpPage() {
  return (
    <ContentPage
      locale="en"
      eyebrow="Support"
      title="Help Center"
      intro="Find answers about accounts, demo trading, settlements, security and the simulation environment. If you need more help, open a ticket."
    >
      <section className="grid gap-4 sm:grid-cols-3">
        {[
          ["Accounts", "Signup, verification, password reset, devices and 2FA."],
          ["Trading", "Stakes, expiries, payouts, settlement and trade history."],
          ["Money", "Demo balance resets, ledger entries and the withdrawal pipeline."],
        ].map(([title, body]) => (
          <div key={title} className="rounded-2xl border border-line bg-panel p-5">
            <h2 className="text-sm font-semibold text-ink">{title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-line bg-panel p-6">
        <h2 className="text-lg font-semibold text-ink">Frequently asked</h2>
        <div className="mt-3">
          {[
            ["Why do I need to verify my email?", "Verification helps us keep account access and security notifications reliable. Demo trading may continue in this build, but verified addresses are required for future real-money features."],
            ["Can I reset my demo balance?", "Yes. Use the reset action in your account overview. The reset is recorded in the ledger and audit trail."],
            ["What happens if my trade expires while I am offline?", "The server settles the trade using the persisted price and clock. The result appears in your trade history and updates the balance when you return."],
            ["Why is a market labelled OTC?", "OTC means the price is not from a single primary exchange, often outside regular hours. OTC markets can behave differently from exchange-priced markets."],
            ["Is the demo terminal the same as a live terminal?", "The intended order and settlement logic are shared. Live execution, real funds and regulated data would be added later under a feature flag."],
            ["How do I enable 2FA?", "Open Security in your account and follow the authenticator setup steps. Keep your recovery options safe."],
            ["What should I do if I lose access to my device?", "Use the session list to revoke unknown sessions and contact support with proof of identity, if required."],
            ["Are payouts guaranteed?", "No. Payout percentages are contract terms for winning trades. Losing trades cost the stake, and results depend on the settlement price."],
          ].map(([question, answer]) => (
            <AccordionItem key={question} title={question}>
              <p>{answer}</p>
            </AccordionItem>
          ))}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-line bg-panel p-6">
          <h2 className="text-lg font-semibold text-ink">Still stuck?</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">Open a support ticket with the email on your account and a clear description. Support can review account and platform questions.</p>
        </div>
        <div className="rounded-2xl border border-gold/25 bg-gold/5 p-6">
          <h2 className="text-lg font-semibold text-ink">Responsible trading</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">Use deposit and loss limits, take breaks, and use cool-off or self-exclusion if trading feels unmanageable. Simulation does not change the risk of the underlying contract.</p>
        </div>
      </section>
    </ContentPage>
  );
}