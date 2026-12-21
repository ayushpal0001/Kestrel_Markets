import Link from "next/link";
import { AlertTriangle, Github, Mail, Twitter } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { getDictionary } from "@/lib/dictionary";

const productLinks = [
  { label: "Markets", href: "markets" },
  { label: "Account types", href: "account-types" },
  { label: "Demo & sandbox", href: "account-types" },
  { label: "Education", href: "education" },
  { label: "Tournaments", href: "tournaments" },
];

const companyLinks = [
  { label: "About", href: "about" },
  { label: "Affiliate program", href: "affiliate" },
  { label: "Refer & earn", href: "refer" },
  { label: "Help center", href: "help" },
  { label: "Contact", href: "contact" },
];

const legalLinks = [
  { label: "Terms", href: "terms" },
  { label: "Privacy", href: "privacy" },
  { label: "Risk disclosure", href: "risk" },
  { label: "AML/KYC policy", href: "aml" },
];

export function SiteFooter({ locale }: { locale: string }) {
  const dict = getDictionary(locale);
  const href = (suffix: string) => `/${locale}/${suffix}`;

  return (
    <footer className="border-t border-line bg-panel/60">
      <div className="border-b border-down/25 bg-down/10 px-4 py-2 text-center text-[11px] font-semibold tracking-[0.12em] text-down">
        SIMULATION - NO REAL MONEY · NOT LICENSED - SIMULATION
      </div>
      <div className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
              A short-term trading terminal for practice and discovery. This environment is a simulation: virtual funds, simulated
              prices, and no real-money deposits.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              Under 18? Try the{" "}
              <a className="font-medium text-accent underline-offset-2 hover:underline" href={`/${locale}/#play`}>
                guest play-and-learn games
              </a>{" "}
              — no account needed.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-gold/25 bg-gold/10 px-3 py-1 text-[11px] font-medium text-gold">
              <span className="h-1.5 w-1.5 rounded-full bg-gold" />
              Demo environment · simulation mode
            </div>
            <div className="mt-5 flex items-center gap-3">
              <a href="#" aria-label="Kestrel on X" className="grid h-9 w-9 place-items-center rounded-lg border border-line text-muted hover:text-ink">
                <Twitter className="h-4 w-4" />
              </a>
              <a href="#" aria-label="Kestrel on GitHub" className="grid h-9 w-9 place-items-center rounded-lg border border-line text-muted hover:text-ink">
                <Github className="h-4 w-4" />
              </a>
              <a href={`mailto:support@kestrel.example`} aria-label="Email Kestrel" className="grid h-9 w-9 place-items-center rounded-lg border border-line text-muted hover:text-ink">
                <Mail className="h-4 w-4" />
              </a>
            </div>
          </div>

          <FooterColumn title={dict.footer.product} links={productLinks.map((item) => ({ label: item.label, href: href(item.href) }))} />
          <FooterColumn title={dict.footer.company} links={companyLinks.map((item) => ({ label: item.label, href: href(item.href) }))} />
          <FooterColumn title={dict.footer.legal} links={legalLinks.map((item) => ({ label: item.label, href: href(item.href) }))} />
        </div>

        <div className="mt-10 rounded-2xl border border-down/25 bg-down/[0.06] p-5">
          <div className="flex gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-down" />
            <div>
              <h2 className="text-sm font-semibold text-ink">{dict.footer.riskTitle}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">{dict.footer.riskText}</p>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-3 border-t border-line pt-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Kestrel Markets. {dict.common.allRights}</p>
          <div className="flex flex-wrap gap-4">
            <Link href={href("terms")}>Terms</Link>
            <Link href={href("privacy")}>Privacy</Link>
            <Link href={href("risk")}>Risk disclosure</Link>
            <Link href={href("aml")}>AML/KYC</Link>
          </div>
          <p>{dict.footer.madeWith}</p>
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-muted/70">
          {dict.footer.sandbox} Kestrel Markets is a fictional demonstration brand. No account can deposit or withdraw real funds.
        </p>
      </div>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: { label: string; href: string }[] }) {
  return (
    <div>
      <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-ink">{title}</h2>
      <ul className="mt-4 space-y-2.5">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="text-sm text-muted transition-colors hover:text-ink">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}