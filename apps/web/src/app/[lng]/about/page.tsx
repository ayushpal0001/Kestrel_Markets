import type { Metadata } from "next";
import { ContentPage } from "@/components/content/content-page";

export const metadata: Metadata = {
  title: "About Kestrel Markets",
  description: "About Kestrel Markets, a simulation-first trading terminal built for clarity and responsible practice.",
};

export default function AboutPage() {
  return (
    <ContentPage
      locale="en"
      eyebrow="Company"
      title="About Kestrel Markets"
      intro="Kestrel is a fictional demonstration brand for a short-term trading terminal. The product is designed around clear pricing, server-side settlement and responsible-trading defaults."
    >
      <section className="grid gap-4 sm:grid-cols-3">
        {[
          ["Clarity", "Payouts, stake limits and settlement rules are shown before you act."],
          ["Simulation first", "Virtual funds and simulated prices are the default; real money is gated."],
          ["Auditability", "Ticks, prices, events and settlement outcomes are persisted for review."],
        ].map(([title, body]) => (
          <div key={title} className="rounded-2xl border border-line bg-panel p-5">
            <h3 className="text-sm font-semibold text-ink">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-line bg-panel p-6">
        <h2 className="text-lg font-semibold text-ink">Our approach</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Short-term contracts are high risk. A terminal can make the mechanics clearer, but it cannot remove the risk. Kestrel therefore ships as a simulation first: users can learn the interface, practise with virtual funds and understand the arithmetic before any real-money discussion.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          The engineering design prioritises server authority: the client cannot set the entry price, the expiry or the balance. Settlement runs from persisted market data inside a database transaction, with an idempotent trade request and an audit trail.
        </p>
      </section>

      <section className="rounded-2xl border border-line bg-panel p-6">
        <h2 className="text-lg font-semibold text-ink">Sample team</h2>
        <p className="mt-2 text-sm text-muted">The names below are fictional placeholders for demonstration purposes.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            ["Dr. Maya Chen", "Head of Product", "Fictional sample"],
            ["Tomas Rivera", "Engineering Lead", "Fictional sample"],
            ["Amara Okafor", "Compliance & Risk", "Fictional sample"],
          ].map(([name, role, note]) => (
            <div key={name} className="rounded-xl border border-line bg-bg/40 p-4">
              <p className="text-sm font-semibold text-ink">{name}</p>
              <p className="text-xs text-muted">{role}</p>
              <p className="mt-2 text-[11px] text-muted/80">{note}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-gold/25 bg-gold/5 p-6">
        <h2 className="text-lg font-semibold text-ink">Status</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Kestrel Markets is a demonstration product. It is not a licensed financial institution and cannot accept deposits or pay profits. Real-money operation would require licensing, compliance, payment partnerships and legal review.
        </p>
      </section>
    </ContentPage>
  );
}