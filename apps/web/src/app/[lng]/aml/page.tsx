import type { Metadata } from "next";
import { ContentPage } from "@/components/content/content-page";

export const metadata: Metadata = {
  title: "AML / KYC Policy",
  description: "Anti-money laundering and know-your-customer policy for Kestrel Markets.",
};

export default function AmlPage() {
  return (
    <ContentPage
      locale="en"
      eyebrow="Compliance"
      title="AML / KYC Policy"
      intro="Kestrel would apply identity verification, sanctions screening and transaction monitoring before supporting real money. This build collects only the information needed for the simulation."
    >
      <section className="rounded-2xl border border-line bg-panel p-6">
        <h2 className="text-lg font-semibold text-ink">Why we verify</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">Know-your-customer and anti-money-laundering checks help prevent fraud, misuse and illegal financial activity. Verification may include identity documents, proof of address and a selfie, depending on the jurisdiction and account tier.</p>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          ["Identity", "Government-issued ID and a matching selfie."],
          ["Address", "A recent utility bill or bank statement, if required."],
          ["Sanctions", "Screening against applicable lists and risk indicators."],
        ].map(([title, body]) => (
          <div key={title} className="rounded-2xl border border-line bg-panel p-5">
            <h3 className="text-sm font-semibold text-ink">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-line bg-panel p-6">
        <h2 className="text-lg font-semibold text-ink">Verification status</h2>
        <ul className="mt-3 space-y-2 text-sm text-muted">
          <li><span className="font-medium text-ink">Not submitted</span> — no documents provided.</li>
          <li><span className="font-medium text-ink">Pending</span> — documents uploaded and under review.</li>
          <li><span className="font-medium text-ink">Approved</span> — checks completed for the requested scope.</li>
          <li><span className="font-medium text-ink">Rejected</span> — additional information or a different review may be required.</li>
        </ul>
        <p className="mt-3 text-xs text-muted">KYC is required for real-money deposits and withdrawals in a future release. Demo accounts are not gated by document verification.</p>
      </section>

      <section className="rounded-2xl border border-line bg-panel p-6">
        <h2 className="text-lg font-semibold text-ink">Transaction monitoring and records</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">The platform would monitor deposits, withdrawals and trading patterns for unusual activity, preserve audit records for the required period, and refuse or freeze activity that cannot be reconciled or that triggers a legal requirement.</p>
      </section>

      <section className="rounded-2xl border border-gold/25 bg-gold/5 p-6">
        <h2 className="text-lg font-semibold text-ink">Your rights and contact</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">You can ask what data is held, request correction where lawful, and ask about verification status. Complaints and data requests go through the contact page. Legal and regulatory obligations may limit some actions.</p>
      </section>
    </ContentPage>
  );
}