import type { Metadata } from "next";
import { ContentPage } from "@/components/content/content-page";
import { ContactForm } from "@/components/contact/contact-form";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact Kestrel Markets for account, platform, complaint or affiliate questions.",
};

export default function ContactPage() {
  return (
    <ContentPage
      locale="en"
      eyebrow="Contact"
      title="Contact us"
      intro="Use the form for general questions, or the help center for searchable answers. Include your account email where relevant."
    >
      <section className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="rounded-2xl border border-line bg-panel p-6">
          <h2 className="text-lg font-semibold text-ink">Send a message</h2>
          <p className="mt-1 text-sm text-muted">This is a simulation demo; the form does not deliver mail.</p>
          <div className="mt-4">
            <ContactForm />
          </div>
        </div>

        <div className="space-y-4">
          {[
            ["Email", "support@kestrel.example", "Placeholder address"],
            ["Support hours", "24/7 simulation", "Human support would be scheduled"],
            ["Complaints", "complaints@kestrel.example", "Formal complaint route"],
            ["Address", "1 Kestrel Plaza, Sample City", "Fictional demo address"],
          ].map(([label, value, note]) => (
            <div key={label} className="rounded-2xl border border-line bg-panel p-5">
              <p className="text-[10px] uppercase tracking-wide text-muted">{label}</p>
              <p className="mt-1 break-all text-sm font-medium text-ink">{value}</p>
              <p className="mt-1 text-[11px] text-muted">{note}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-gold/25 bg-gold/5 p-6">
        <h2 className="text-lg font-semibold text-ink">Urgent safety concerns</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          If you are in crisis or need emergency help, contact your local emergency services. Trading platforms are not emergency services.
        </p>
      </section>
    </ContentPage>
  );
}