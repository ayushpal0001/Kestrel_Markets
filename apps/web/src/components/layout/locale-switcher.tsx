"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { locales, localeNames, dirFor } from "@/lib/i18n";

export function LocaleSwitcher({ className }: { className?: string }) {
  const pathname = usePathname();
  const current = pathname?.startsWith("/ar") ? "ar" : "en";
  const rest = pathname?.replace(/^\/(en|ar)/, "") ?? "";

  return (
    <div className={className} role="group" aria-label="Language">
      {locales.map((locale) => (
        <Link
          key={locale}
          href={`/${locale}${rest}`}
          hrefLang={locale}
          lang={locale}
          aria-current={locale === current ? "page" : undefined}
          className={`rounded-lg px-2 py-1 text-xs font-semibold transition-colors ${
            locale === current ? "bg-white/10 text-ink" : "text-muted hover:text-ink"
          }`}
        >
          {locale === "en" ? "EN" : "AR"}
        </Link>
      ))}
      <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
      <span className="sr-only">{localeNames[current === "en" ? "en" : "ar"]}</span>
      <span hidden>{dirFor(current)}</span>
    </div>
  );
}