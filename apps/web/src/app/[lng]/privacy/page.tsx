import type { Metadata } from "next";
import { ContentPage } from "@/components/content/content-page";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Kestrel Markets handles personal data in its simulation environment.",
};

export default function PrivacyPage() {
  return (
    <ContentPage
      locale="en"
      eyebrow="Legal"
      title="Privacy Policy"
      intro="This is a demonstration privacy notice. It describes the data categories a simulated trading platform would collect and the protections it would apply."
    >
      <section className="rounded-2xl border border-line bg-panel p-6">
        <h2 className="text-lg font-semibold text-ink">What we collect</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">Account data (name, email, country, date of birth), device and session metadata, trade and ledger records, support messages, and preference settings. Payment data is not collected in simulation mode.</p>
      </section>
      <section className="rounded-2xl border border-line bg-panel p-6">
        <h2 className="text-lg font-semibold text-ink">Why we collect it</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">To operate the account, process and settle demo trades, manage support, comply with applicable record-keeping expectations, and improve the product. We do not sell personal data.</p>
      </section>
      <section className="rounded-2xl border border-line bg-panel p-6">
        <h2 className="text-lg font-semibold text-ink">How it is protected</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">Access is limited to authorised staff, sensitive fields are encrypted in transit and at rest, and production systems would use role-based access, audit logs and retention limits.</p>
      </section>
      <section className="rounded-2xl border border-line bg-panel p-6">
        <h2 className="text-lg font-semibold text-ink">Your choices</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">You can request access, correction or deletion of account data subject to legal retention obligations. Marketing consent is optional and can be changed in settings.</p>
      </section>
      <section className="rounded-2xl border border-gold/25 bg-gold/5 p-6">
        <h2 className="text-lg font-semibold text-ink">Retention and contact</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">Records are retained for the period needed for operations, fraud prevention and legal compliance. Contact the address on the contact page with privacy questions.</p>
      </section>
    </ContentPage>
  );
}