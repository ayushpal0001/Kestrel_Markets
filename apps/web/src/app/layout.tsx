import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { SiteShell } from "@/components/layout/site-shell";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://kestrel.markets"),
  title: {
    default: "Kestrel Markets — Short-term trading, practiced safely",
    template: "%s | Kestrel Markets",
  },
  description:
    "Practice short-term Up/Down trades on forex, crypto, commodities, stocks and indices with $10,000 in demo funds. Simulated prices, fixed payouts, server-side settlement. Real-money trading disabled.",
  applicationName: "Kestrel Markets",
  keywords: [
    "demo trading",
    "binary options practice",
    "short term trading",
    "forex demo",
    "crypto demo",
    "simulated trading",
  ],
  openGraph: {
    type: "website",
    siteName: "Kestrel Markets",
    title: "Kestrel Markets — Try the free demo",
    description:
      "A clear, simulation-first trading terminal. 46 markets, fixed payouts, and a $10,000 demo account. No real money.",
    url: "https://kestrel.markets",
    images: [{ url: "/og.svg", width: 1200, height: 630, alt: "Kestrel Markets terminal" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Kestrel Markets — Try the free demo",
    description: "Simulation-first trading practice with $10,000 virtual funds.",
    images: ["/og.svg"],
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" dir="ltr">
      <body className={`${inter.variable} ${mono.variable} font-sans`}>
        <Providers>
          <SiteShell>{children}</SiteShell>
        </Providers>
      </body>
    </html>
  );
}