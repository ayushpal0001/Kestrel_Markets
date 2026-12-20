import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Building,
  Check,
  Clock,
  Coins,
  CreditCard,
  Headset,
  LockKeyhole,
  LineChart,
  ShieldCheck,
  Sparkles,
  Star,
  Wallet,
  Zap,
} from "lucide-react";
import { MiniChart } from "@/components/landing/mini-chart";
import { Ticker } from "@/components/landing/ticker";
import { CountUp, Mascot, PredictionGame, Reveal } from "@/components/ui/motion";
import { Art } from "@/components/ui/art";
import { AccordionItem } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Section, SectionHeading } from "@/components/ui/section";
import { Badge } from "@/components/ui/badge";
import { getDictionary } from "@/lib/dictionary";

export const metadata: Metadata = {
  title: "Kestrel Markets — Short-term trading, practiced safely",
  description:
    "Practice short-term Up/Down trades on forex, crypto, commodities, stocks and indices with $10,000 in demo funds. Simulated prices, fixed payouts, server-side settlement. Real-money trading disabled.",
  openGraph: {
    title: "Kestrel Markets — Try the free demo",
    description:
      "A clear, simulation-first trading terminal. 46 markets, fixed payouts, and a $10,000 demo account. No real money.",
    type: "website",
  },
};

const steps = [
  {
    id: "01",
    title: "Create your demo account",
    body: "Sign up in seconds. You get $10,000 in virtual funds, a demo wallet and a clean terminal. No card, no real deposit.",
    icon: Sparkles,
  },
  {
    id: "02",
    title: "Choose a market and a direction",
    body: "Pick from 46 forex, crypto, commodity, stock and index markets. Choose Up or Down and set a stake between the published min and max.",
    icon: BarChart3,
  },
  {
    id: "03",
    title: "Watch the countdown, get settled",
    body: "The server locks your entry price and expiry. Live P/L updates on your screen; at expiry the settlement price decides the result. Win pays the fixed payout, loss costs the stake, tie refunds.",
    icon: Zap,
  },
];

const features = [
  {
    icon: ShieldCheck,
    title: "Settlement the server owns",
    body: "Entry price, expiry, settlement price and outcome are validated server-side inside a transaction. Client clocks and prices never decide a result.",
  },
  {
    icon: LineChart,
    title: "A terminal you can read",
    body: "Candlesticks, line and area views, timeframes from 5 seconds to 4 hours, indicators and drawing tools — with a countdown tied to the expiry line.",
  },
  {
    icon: Coins,
    title: "Fixed, visible payouts",
    body: "The payout percentage is shown before you commit. Projected profit updates as you change the stake. No mystery spreads on the demo price.",
  },
  {
    icon: Wallet,
    title: "Demo first, live later",
    body: "Every new account starts with $10,000 virtual USD. Real money remains behind an off feature flag until licensing and providers are ready.",
  },
  {
    icon: LockKeyhole,
    title: "Auditable by design",
    body: "Ticks, candles, trade events and settlement prices are persisted. Every trade can be reproduced and audited after the fact.",
  },
  {
    icon: Headset,
    title: "Responsible by default",
    body: "Deposit limits, daily loss limits, session reminders, cool-off and self-exclusion are built into the account, not bolted on later.",
  },
];

const categories = [
  { name: "Forex", count: "12 pairs", description: "Major, minor and exotic pairs, with session-aware OTC labels.", accent: "from-blue-500/20 to-blue-500/0" },
  { name: "Crypto", count: "12 assets", description: "Round-the-clock markets, including OTC labels where applicable.", accent: "from-green-500/20 to-green-500/0" },
  { name: "Commodities", count: "6 markets", description: "Metals, energy and copper with clearly marked session hours.", accent: "from-gold/20 to-gold/0" },
  { name: "Stocks", count: "10 names", description: "Large-cap symbols with exchange-aware session notes.", accent: "from-purple-500/20 to-purple-500/0" },
  { name: "Indices", count: "6 benchmarks", description: "Major indices with session awareness and OTC markers.", accent: "from-cyan-500/20 to-cyan-500/0" },
];

const plans = [
  {
    name: "Standard",
    price: "$0",
    note: "For new practice accounts",
    features: ["One demo account with $10,000", "All 46 simulated markets", "Standard payout schedule", "Email support", "1 active device session"],
    highlighted: false,
  },
  {
    name: "Pro",
    price: "$0",
    note: "For serious practice",
    features: ["Everything in Standard", "Higher demo stake ceiling", "Priority support queue", "Advanced dashboards and exports", "Up to 3 device sessions"],
    highlighted: true,
  },
  {
    name: "VIP",
    price: "$0",
    note: "For deep practice",
    features: ["Everything in Pro", "Highest practice limits", "Dedicated human onboarding", "Private tournament events", "Custom reporting"],
    highlighted: false,
  },
];

const comparisonRows = [
  ["Demo funds", "$10,000", "$10,000 + practice boost", "$10,000 + practice boost"],
  ["Markets", "46", "46 + OTC previews", "46 + OTC previews"],
  ["Max stake (demo)", "$5,000", "$25,000", "$100,000"],
  ["Support", "Email", "Priority email + chat", "Dedicated onboarding"],
  ["Tournaments", "Standard events", "All events", "Private events"],
  ["KYC required", "No (demo)", "No (demo)", "No (demo)"],
  ["Real-money transfers", "Disabled", "Disabled", "Disabled"],
];

const faqs = [
  {
    q: "Is this real trading?",
    a: "No. Kestrel ships in simulation mode. Your funds are virtual, prices are generated by a simulator, and the platform cannot move real money. Real-money trading is disabled by a feature flag until licensing, payment providers and legal review are complete.",
  },
  {
    q: "What happens if I pick the wrong direction?",
    a: "The trade loses the stake. You do not owe anything beyond the funds committed to that trade. In demo mode, the balance simply decreases by the stake.",
  },
  {
    q: "What does a 78% payout mean?",
    a: "A $100 stake returns $178 on a win, including the stake. A loss costs $100. Payouts vary by asset, volatility and expiry, and are shown before you place the trade.",
  },
  {
    q: "Why is some market labelled OTC?",
    a: "OTC means the price is not from a single primary exchange, often outside regular hours. OTC markets can have wider spreads and less directly comparable quotes. The label is intentional.",
  },
  {
    q: "Can I reset my demo balance?",
    a: "Yes. From the account area you can reset the demo wallet back to the starting balance. Every reset is recorded in the ledger and audit trail.",
  },
  {
    q: "When will real money be supported?",
    a: "Not yet. Kestrel is a simulation product in this build. Real-money mode requires licensing, compliant payment providers, KYC/AML processes and legal review, and would be switched on by a feature flag.",
  },
];

export default function HomePage() {
  const dict = getDictionary("en");

  return (
    <div>
      <section className="relative overflow-hidden bg-grid">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-24 top-[-10rem] h-[32rem] w-[32rem] rounded-full bg-accent/20 blur-[120px]" />
          <div className="absolute right-[-10rem] top-24 h-[28rem] w-[28rem] rounded-full bg-up/10 blur-[120px]" />
        </div>

        <div className="relative mx-auto max-w-[1400px] px-4 pb-16 pt-14 sm:px-6 lg:pt-20">
          <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-line bg-panel2/70 px-3 py-1.5 text-xs text-muted">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-up opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-up" />
                </span>
                {dict.hero.badge}
              </div>

              <h1 className="mt-6 text-balance text-4xl font-semibold leading-[1.05] tracking-tight text-ink sm:text-5xl lg:text-6xl">
                Short-term trades,{" "}
                <span className="bg-gradient-to-r from-blue-400 via-ink to-up bg-clip-text text-transparent">priced clearly.</span>
              </h1>

              <p className="mt-6 max-w-xl text-base leading-relaxed text-muted sm:text-lg">{dict.hero.subtitle}</p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/en/signup">
                  <Button size="lg" className="w-full sm:w-auto">
                    {dict.hero.ctaPrimary} <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/en/login">
                  <Button size="lg" variant="secondary" className="w-full sm:w-auto">
                    {dict.hero.ctaSecondary}
                  </Button>
                </Link>
                <a href="#play">
                  <Button size="lg" variant="ghost" className="w-full sm:w-auto">
                    <Sparkles className="h-4 w-4 text-gold" /> Play a practice round
                  </Button>
                </a>
              </div>

              <p className="mt-3 text-xs text-muted">{dict.hero.note}</p>

              <dl className="mt-8 grid max-w-lg grid-cols-2 gap-4 text-sm sm:grid-cols-3">
                {[
                  [dict.hero.statMarkets, "Markets"],
                  [dict.hero.statPayout, "Pricing"],
                  [dict.hero.statSettlement, "Settlement"],
                ].map(([value, label]) => (
                  <div key={label}>
                    <dt className="text-xs uppercase tracking-wide text-muted">{label}</dt>
                    <dd className="mt-1 font-medium text-ink">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="relative">
              <div className="absolute -inset-6 rounded-[2rem] bg-gradient-to-br from-accent/20 via-transparent to-up/10 blur-2xl" />
              <Card className="relative overflow-hidden">
                <CardHeader className="flex flex-row items-center justify-between gap-4 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-ink">BTC/USD</p>
                      <Badge variant="green">Simulated</Badge>
                    </div>
                    <p className="text-xs text-muted">Kestrel feed · 5-second candles</p>
                  </div>
                  <div className="text-right">
                    <p className="tabular text-lg font-semibold text-ink">$67,421.50</p>
                    <p className="text-xs font-medium text-up">+0.72%</p>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="h-56 sm:h-64">
                    <MiniChart />
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-4 text-center">
                    {[
                      ["Payout", "82%"],
                      ["Example expiry", "30s"],
                      ["Stake", "$10"],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <p className="text-[10px] uppercase tracking-wide text-muted">{label}</p>
                        <p className="tabular mt-0.5 text-sm font-semibold text-ink">{value}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <div className="absolute -bottom-5 -left-3 hidden rounded-xl border border-line bg-panel2 p-3 shadow-glow sm:block">
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-lg bg-up/15 text-up">
                    <Zap className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-muted">Projected profit</p>
                    <p className="text-sm font-semibold text-up">+$17.80</p>
                  </div>
                </div>
              </div>
              <div className="absolute -right-3 top-10 hidden rounded-xl border border-line bg-panel2 px-3 py-2 shadow-glow sm:block">
                <p className="text-[10px] uppercase tracking-wide text-muted">{dict.hero.expiryLabel}</p>
                <p className="tabular text-sm font-semibold text-ink">00:30</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="px-4 sm:px-6">
        <div className="relative mx-auto max-w-[1400px] overflow-hidden rounded-3xl border border-line bg-panel shadow-card">
          <Art src="hero-kite.svg" alt="A kite flying over a chart sky" className="w-full animate-float-slow" eager />
          <div className="absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-line bg-bg/85 px-3 py-1.5 text-xs font-medium text-ink backdrop-blur">
            <Sparkles className="h-4 w-4 text-gold" /> Play. Practice. Learn.
          </div>
        </div>
      </section>

      <Ticker />

      <section className="border-y border-line bg-panel/40">
        <div className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6">
          <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
            {[
              { value: 46, label: "simulated markets" },
              { value: 78, label: "example payout shown upfront", suffix: "%" },
              { value: 30, label: "example expiry, in seconds", suffix: "s" },
              { value: 10000, label: "demo funds", prefix: "$" },
            ].map((stat, index) => (
              <Reveal key={stat.label} delay={index * 80}>
                <div className="rounded-2xl border border-line bg-panel/60 px-4 py-4 transition-colors hover:border-accent/30">
                  <p className="tabular text-2xl font-semibold text-ink sm:text-3xl">
                    <CountUp value={stat.value} prefix={stat.prefix} />
                    {stat.suffix}
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-muted">{stat.label}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <Section id="play" className="relative overflow-hidden">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6">
          <div className="grid items-center gap-10 lg:grid-cols-[0.9fr_1.1fr]">
            <Reveal>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Play & learn</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                Guess the next move. Learn from every round.
              </h2>
              <p className="mt-4 max-w-lg text-base leading-relaxed text-muted">
                A practice quiz with no money and no real price. Pick Up or Down, get instant feedback, and build the
                habit of checking the payout, stake and expiry before you decide.
              </p>
              <div className="mt-6 flex items-center gap-5">
                <Mascot className="h-32 w-32 shrink-0" />
                <div className="grid flex-1 grid-cols-3 gap-2">
                  {[
                    { icon: Star, label: "Practice stars" },
                    { icon: Zap, label: "Streaks" },
                    { icon: ShieldCheck, label: "No real funds" },
                  ].map(({ icon: Icon, label }) => (
                    <div key={label} className="rounded-xl border border-line bg-panel/70 px-2 py-3 text-center">
                      <Icon className="mx-auto h-4 w-4 text-accent" />
                      <p className="mt-1 text-[10px] font-medium text-muted">{label}</p>
                    </div>
                  ))}
                </div>
              </div>
              <p className="mt-4 text-[11px] leading-relaxed text-muted">
                This is a learning game, not a trading signal. Real prices and settlements are handled by the server.
              </p>
            </Reveal>
            <Reveal delay={120} className="w-full">
              <PredictionGame />
            </Reveal>
          </div>
        </div>
      </Section>

      <Section id="how">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6">
          <SectionHeading
            eyebrow="How it works"
            title="Practice first. Understand the mechanics."
            description="Three steps from signup to a settled trade. The demo uses the same order flow and settlement arithmetic as the future live product, with simulated inputs."
          />

          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {steps.map((step, index) => (
              <Reveal key={step.id} delay={index * 80} className="h-full">
                <div className="group relative h-full rounded-2xl border border-line bg-panel p-6 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-accent/40 hover:shadow-glow">
                  <div className="flex items-center justify-between">
                    <span className="grid h-11 w-11 place-items-center rounded-xl bg-accent/15 text-accent transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3">
                      <step.icon className="h-5 w-5" />
                    </span>
                    <span className="tabular text-3xl font-semibold text-white/10">{step.id}</span>
                  </div>
                  <h3 className="mt-5 text-lg font-semibold text-ink">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{step.body}</p>
                </div>
              </Reveal>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-up" /> Server-side entry and expiry</span>
            <span className="inline-flex items-center gap-1.5"><LockKeyhole className="h-4 w-4 text-up" /> No client-side price trust</span>
            <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4 text-up" /> 5-second to 4-hour expiries</span>
          </div>
        </div>
      </Section>

      <section className="border-y border-line bg-panel/40">
        <div className="mx-auto max-w-[1400px] px-4 py-16 sm:px-6">
          <SectionHeading
            eyebrow="Why Kestrel"
            title="Clarity is a feature."
            description="Most trading platforms bury the important numbers. Kestrel shows the payout, the risk and the settlement rule before you act."
          />
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature, index) => (
              <Reveal key={feature.title} delay={index * 70} className="h-full">
                <Card className="group h-full transition-all duration-300 hover:-translate-y-1 hover:border-accent/40 hover:shadow-glow">
                  <CardHeader>
                    <span className="mb-1 grid h-10 w-10 place-items-center rounded-xl bg-white/5 text-accent transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3">
                      <feature.icon className="h-5 w-5" />
                    </span>
                    <CardTitle>{feature.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription>{feature.body}</CardDescription>
                  </CardContent>
                </Card>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <Section id="markets">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <SectionHeading
              align="left"
              eyebrow="Markets"
              title="46 simulated assets across five categories"
              description="Browse the asset catalogue to see payout ranges, min/max stakes and OTC labels. Every market is simulated in this environment."
            />
            <Link href="/en/assets" className="shrink-0 text-sm font-medium text-accent hover:text-blue-400">
              View all assets <ArrowRight className="ml-1 inline h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((category, index) => (
              <Reveal key={category.name} delay={index * 60} className="h-full">
                <div className="group relative h-full overflow-hidden rounded-2xl border border-line bg-panel p-6 transition-all duration-300 hover:-translate-y-1 hover:border-accent/40 hover:shadow-glow">
                  <div className={`absolute inset-x-0 top-0 h-24 bg-gradient-to-b ${category.accent} transition-opacity duration-300 group-hover:opacity-100`} />
                  <div className="relative">
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-semibold text-ink">{category.name}</h3>
                      <span className="rounded-full border border-line bg-panel2 px-2 py-0.5 text-[11px] text-muted">{category.count}</span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-muted">{category.description}</p>
                  </div>
                </div>
              </Reveal>
            ))}
            <Link href="/en/assets" className="flex flex-col justify-between rounded-2xl border border-dashed border-line bg-panel2/40 p-6 transition-colors hover:border-accent/50">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent/10 text-accent">
                <LineChart className="h-5 w-5" />
              </span>
              <span className="mt-6 text-sm font-medium text-ink">Browse the full asset catalogue and conditions</span>
              <ArrowRight className="mt-2 h-4 w-4 text-muted" />
            </Link>
          </div>
        </div>
      </Section>

      <Section id="accounts" className="bg-panel/40">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6">
          <SectionHeading
            eyebrow="Account types"
            title="Pick a pace. Keep the demo free."
            description="Tiers are based on cumulative deposits in a future real-money product. Today, every account gets the same demo environment."
          />

          <div className="mt-10 grid gap-4 lg:grid-cols-3">
            {plans.map((plan, index) => (
              <Reveal key={plan.name} delay={index * 80} className="h-full">
                <Card
                  className={`group h-full transition-all duration-300 hover:-translate-y-1 hover:shadow-glow ${plan.highlighted ? "border-accent/40 shadow-glow" : ""}`}
                >
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>{plan.name}</CardTitle>
                    {plan.highlighted && <Badge variant="blue">Most popular</Badge>}
                  </div>
                  <p className="text-xs text-muted">{plan.note}</p>
                </CardHeader>
                <CardContent>
                  <p className="mt-2 text-3xl font-semibold text-ink">{plan.price}</p>
                  <p className="text-xs text-muted">for demo practice</p>
                  <ul className="mt-5 space-y-2.5">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2 text-sm text-muted">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-up" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <Link href="/en/signup" className="mt-6 block">
                    <Button variant={plan.highlighted ? "primary" : "secondary"} className="w-full">
                      Start practicing
                    </Button>
                  </Link>
                </CardContent>
                </Card>
              </Reveal>
            ))}
          </div>

          <div className="mt-10 overflow-x-auto rounded-2xl border border-line">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-panel2">
                <tr>
                  <th className="px-4 py-3 font-medium text-muted">Capability</th>
                  <th className="px-4 py-3 font-medium text-ink">Standard</th>
                  <th className="px-4 py-3 font-medium text-ink">Pro</th>
                  <th className="px-4 py-3 font-medium text-ink">VIP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {comparisonRows.map(([row, standard, pro, vip]) => (
                  <tr key={row}>
                    <td className="px-4 py-3 text-muted">{row}</td>
                    <td className="px-4 py-3 text-ink">{standard}</td>
                    <td className="px-4 py-3 text-ink">{pro}</td>
                    <td className="px-4 py-3 text-ink">{vip}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-muted">Tiers are illustrative for future real-money accounts. Demo accounts are not tier-gated.</p>
        </div>
      </Section>

      <Section id="payments">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6">
          <SectionHeading
            eyebrow="Deposits & withdrawals"
            title="Sandbox payments, clearly labelled"
            description="When real-money payments are enabled, the same cashier flow will support multiple providers. Today every method is a simulation with no money movement."
          />
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: CreditCard, name: "Card", note: "Sandbox card fields" },
              { icon: Wallet, name: "Bank transfer", note: "Sandbox reference" },
              { icon: Coins, name: "Crypto (USDT)", note: "Sandbox address" },
              { icon: Building, name: "Local methods", note: "UPI / Pawal sandbox" },
            ].map((method) => (
              <Card key={method.name}>
                <CardContent className="flex items-start gap-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent">
                    <method.icon className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-ink">{method.name}</p>
                      <Badge variant="gold">Sandbox</Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted">{method.note}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <p className="mt-4 text-xs text-muted">Withdrawals follow a status pipeline: requested → processing → paid or rejected. KYC is required for real withdrawals in a future release.</p>
        </div>
      </Section>

      <Section id="faq" className="bg-panel/40">
        <div className="mx-auto max-w-[900px] px-4 sm:px-6">
          <SectionHeading eyebrow="FAQ" title="Questions, answered plainly" description="If your question is not here, the help center has more detail and a ticket system." />
          <div className="mt-8 rounded-2xl border border-line bg-panel px-5">
            {faqs.map((item) => (
              <AccordionItem key={item.q} title={item.q}>
                <p>{item.a}</p>
              </AccordionItem>
            ))}
          </div>
        </div>
      </Section>

      <Section>
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6">
          <div className="overflow-hidden rounded-3xl border border-accent/25 bg-gradient-to-br from-accent/15 via-panel to-panel p-8 sm:p-12">
            <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
              <div>
                <h2 className="text-balance text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                  Try the terminal with $10,000 in virtual funds.
                </h2>
                <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
                  Create an account, open any market, place a $10 Up trade with a 30-second expiry, and watch the server settle it. No card, no real money.
                </p>
                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                  <Link href="/en/signup">
                    <Button size="lg">
                      {dict.common.tryDemo} <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Link href="/en/education">
                    <Button size="lg" variant="secondary">Learn the basics</Button>
                  </Link>
                </div>
              </div>
              <div className="rounded-2xl border border-line bg-bg/60 p-5">
                <p className="text-xs uppercase tracking-wide text-muted">Read before you trade</p>
                <ul className="mt-3 space-y-2 text-xs leading-relaxed text-muted">
                  <li>You can lose your entire stake.</li>
                  <li>Short-term trading is high risk and not suitable for everyone.</li>
                  <li>Simulated results are not a forecast of real results.</li>
                  <li>Real-money trading is disabled pending licensing and legal review.</li>
                </ul>
                <Link href="/en/risk" className="mt-4 inline-block text-xs font-medium text-accent hover:text-blue-400">
                  Read the full risk disclosure
                </Link>
              </div>
            </div>
          </div>
        </div>
      </Section>
    </div>
  );
}