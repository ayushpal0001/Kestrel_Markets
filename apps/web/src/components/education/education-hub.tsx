"use client";

import { useMemo, useState } from "react";
import { BookOpen, Headset, Play, Search } from "lucide-react";
import { Art } from "@/components/ui/art";
import { EducationQuiz } from "@/components/education/education-quiz";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Reveal } from "@/components/ui/motion";

type Article = { slug: string; title: string; excerpt: string; category: string; readingTime: number; body: string };
type Video = { title: string; description: string; duration: string; level: string };
type Term = { term: string; definition: string; category: string };

const articles: Article[] = [
  {
    slug: "how-payouts-work",
    title: "How payouts work on short-term trades",
    excerpt: "Payout percentages are set by the asset and expiry, not by your prediction. Here is the arithmetic.",
    category: "Trading basics",
    readingTime: 4,
    body: "A 78% payout means a $100 stake returns $178 on a win, including your stake. The house edge is built into that percentage.",
  },
  {
    slug: "reading-candlesticks",
    title: "Reading a candlestick in 60 seconds",
    excerpt: "Body, wicks, direction and context — the minimum you need to read a price chart.",
    category: "Charts",
    readingTime: 3,
    body: "A candle shows the open, high, low and close for a chosen period. Wicks show how far price travelled in both directions.",
  },
  {
    slug: "risk-management",
    title: "Risk management when every trade is small",
    excerpt: "Fixed-stakes feel small until a losing streak adds up. Size for the streak, not the single trade.",
    category: "Risk",
    readingTime: 5,
    body: "A trade is a binary outcome with a fixed payout. Use demo mode to test a stake size and a timing plan for at least 50 trades.",
  },
  {
    slug: "demo-vs-live",
    title: "Demo vs live: what is the same, what is not",
    excerpt: "The engine and interface are shared. The money is not. Know the difference before you trade.",
    category: "Accounts",
    readingTime: 3,
    body: "Demo accounts use virtual funds and simulated prices. Live accounts would use real funds and regulated market data.",
  },
  {
    slug: "expiries-and-timestamps",
    title: "Expiry, timestamps and the settlement price",
    excerpt: "Why your trade settles on the server's price and clock, not your screen.",
    category: "Trading basics",
    readingTime: 4,
    body: "When you place a trade, the server locks the entry price and the expiry time. At expiry, the settlement price is taken from the persisted tick.",
  },
  {
    slug: "market-hours-otc",
    title: "Market hours, sessions and OTC markets",
    excerpt: "Why some markets are labelled OTC and what that means for price ticks.",
    category: "Markets",
    readingTime: 3,
    body: "Major forex and index markets have sessions. Outside those sessions, prices may be synthesized from a model rather than a single exchange feed.",
  },
];

const videos: Video[] = [
  { title: "Demo walkthrough: placing your first trade", description: "A 3-minute tour of the terminal, stake sizing and a 30-second expiry.", duration: "3:18", level: "Beginner" },
  { title: "Reading the payout and expiry panel", description: "How payout %, min/max stake and expiry mode affect your trade.", duration: "2:22", level: "Beginner" },
  { title: "Responsible trading habits", description: "Limits, cool-off and session reminders explained.", duration: "4:00", level: "All" },
];

const terms: Term[] = [
  { term: "Payout", definition: "The percentage of your stake received on a winning trade, in addition to the returned stake.", category: "Trading" },
  { term: "Up / Down", definition: "A prediction that the settlement price will be higher (Up) or lower (Down) than the locked entry price at expiry.", category: "Trading" },
  { term: "Expiry", definition: "The exact moment a trade is settled using the server's price and clock.", category: "Trading" },
  { term: "Stake", definition: "The amount of funds committed to a trade. A losing trade costs the stake.", category: "Trading" },
  { term: "Tie", definition: "A settlement where the price equals the entry price exactly. The stake is refunded.", category: "Trading" },
  { term: "OTC", definition: "Over-the-counter. A market priced outside a single primary exchange, often outside regular hours.", category: "Markets" },
  { term: "GBM", definition: "Geometric Brownian motion, a model of price movement with drift and volatility used by the simulator.", category: "Market data" },
  { term: "OHLC", definition: "Open, high, low and close — the four prices that make up a candle.", category: "Charts" },
  { term: "SMA / EMA", definition: "Simple and exponential moving averages, which smooth price history to show trend direction.", category: "Indicators" },
  { term: "RSI", definition: "Relative Strength Index, a momentum oscillator typically ranging from 0 to 100.", category: "Indicators" },
  { term: "Bollinger Bands", definition: "A moving average with volatility bands above and below it.", category: "Indicators" },
  { term: "MACD", definition: "Moving Average Convergence Divergence, a trend and momentum indicator.", category: "Indicators" },
  { term: "Drawdown", definition: "The peak-to-trough decline in an account balance or equity curve.", category: "Risk" },
  { term: "Settlement", definition: "The server-side resolution of a trade at expiry using a persisted price.", category: "Trading" },
  { term: "Demo account", definition: "An account with virtual funds used to practise trading. It is not real money.", category: "Accounts" },
];

export function EducationHub() {
  const [tab, setTab] = useState<"articles" | "videos" | "glossary">("articles");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (tab === "articles") return articles.filter((item) => !q || `${item.title} ${item.excerpt} ${item.category}`.toLowerCase().includes(q));
    if (tab === "videos") return videos.filter((item) => !q || `${item.title} ${item.description} ${item.level}`.toLowerCase().includes(q));
    return terms.filter((item) => !q || `${item.term} ${item.definition} ${item.category}`.toLowerCase().includes(q));
  }, [tab, query]);

  return (
    <div className="space-y-6">
      <EducationQuiz />

      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-panel p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search lessons, articles and glossary terms"
            className="h-11 w-full rounded-xl border border-line bg-panel2 pl-9 pr-3 text-sm text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
            aria-label="Search education"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {([
            ["articles", "Articles", BookOpen],
            ["videos", "Videos", Headset],
            ["glossary", "Glossary", BookOpen],
          ] as const).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              onClick={() => setTab(value)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                tab === value ? "border-accent bg-accent/15 text-ink" : "border-line bg-panel2 text-muted hover:text-ink"
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>
      </div>

      {tab === "articles" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(filtered as Article[]).map((article) => (
            <Reveal key={article.slug} className="h-full">
              <Card className="flex h-full flex-col transition-all duration-300 hover:-translate-y-1 hover:border-accent/40 hover:shadow-glow">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <Badge>{article.category}</Badge>
                    <span className="text-[11px] text-muted">{article.readingTime} min read</span>
                  </div>
                  <CardTitle className="mt-2 text-base">{article.title}</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col">
                  <CardDescription>{article.excerpt}</CardDescription>
                  <p className="mt-3 text-xs leading-relaxed text-muted">{article.body}</p>
                </CardContent>
              </Card>
            </Reveal>
          ))}
        </div>
      )}

      {tab === "videos" && (
        <div className="grid gap-4 sm:grid-cols-3">
          {(filtered as Video[]).map((video) => (
            <Reveal key={video.title} className="h-full">
              <Card className="h-full transition-all duration-300 hover:-translate-y-1 hover:border-accent/40 hover:shadow-glow">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <Badge variant="blue">{video.level}</Badge>
                    <span className="tabular text-[11px] text-muted">{video.duration}</span>
                  </div>
                  <CardTitle className="mt-2 text-base">{video.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription>{video.description}</CardDescription>
                  <div className="relative mt-4 overflow-hidden rounded-xl border border-line bg-panel2/60">
                    <Art src="video-thumbnail.svg" alt="" decorative className="aspect-video w-full object-cover" eager />
                    <span className="absolute inset-0 grid place-items-center">
                      <span className="grid h-12 w-12 place-items-center rounded-full bg-bg/85 text-ink shadow-card backdrop-blur">
                        <Play className="h-5 w-5 translate-x-0.5" />
                      </span>
                    </span>
                  </div>
                  <p className="mt-2 text-center text-[11px] text-muted">Video placeholder · lesson content in the full hub</p>
                </CardContent>
              </Card>
            </Reveal>
          ))}
        </div>
      )}

      {tab === "glossary" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(filtered as Term[]).map((item) => (
            <Reveal key={item.term} className="h-full">
              <div className="h-full rounded-2xl border border-line bg-panel p-5 transition-all duration-300 hover:-translate-y-1 hover:border-accent/40 hover:shadow-glow">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-ink">{item.term}</h3>
                  <Badge>{item.category}</Badge>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted">{item.definition}</p>
              </div>
            </Reveal>
          ))}
        </div>
      )}

      {filtered.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line p-10 text-center">
          <p className="text-sm font-medium text-ink">No results found</p>
          <p className="mt-1 text-xs text-muted">Try a different term or clear the search.</p>
        </div>
      )}

      <p className="text-[11px] leading-relaxed text-muted">
        Educational content is informational and not financial advice. Simulated examples do not represent real market results.
      </p>
    </div>
  );
}