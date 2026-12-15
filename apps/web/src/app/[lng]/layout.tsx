import { locales } from "@/lib/i18n";

export const dynamicParams = false;

export function generateStaticParams() {
  return locales.map((lng) => ({ lng }));
}

export default function LocaleLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}