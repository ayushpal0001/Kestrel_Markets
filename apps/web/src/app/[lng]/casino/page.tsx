import type { Metadata } from "next";
import { ArrowRight, Headphones, LockKeyhole, RotateCcw, Sparkles, Timer, Wallet } from "lucide-react";
import Link from "next/link";
import { ContentPage } from "@/components/content/content-page";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Casino",
  description: "Original provably-fair casino games, shared bet panel, auto-bet and a mock provider.",
};

export default function CasinoPage() {
  return (
    <ContentPage
      locale="en"
      eyebrow="Casino · Phase 3"
      title="Original casino games with fair seeds and server-authoritative outcomes."
      intro="Dice, Limbo, Crash, Plinko, Mines, Keno, Hi-Lo, Coin Flip, Wheel, Tower, Roulette and Blackjack. House edge is configurable per game, with a 1% default within admin policy. Slots and live tables arrive through the provider adapter."
      backHref="/assets"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="gold">ORIGINALS</Badge>
        <Badge>Mock provider</Badge>
        <Badge>Provably fair</Badge>
        <Badge>Server authoritative</Badge>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { icon: Sparkles, title: "Dice / Limbo", body: "Curve-based outcomes with a shared bet panel, manual and auto modes." },
          { icon: Timer, title: "Crash", body: "Server-driven rounds with a betting window, ticking multiplier and server-time cash-out." },
          { icon: LockKeyhole, title: "Mines / Plinko", body: "Stateful games persist and resume after refresh or crash." },
          { icon: RotateCcw, title: "Verification", body: "Server-seed hash committed before play, client seed, nonce and a standalone verifier." },
        ].map(({ icon: Icon, title, body }) => (
          <div key={title} className="rounded-2xl border border-line bg-panel p-5">
            <Icon className="h-5 w-5 text-gold" />
            <h2 className="mt-3 text-sm font-semibold text-ink">{title}</h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">{body}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-line bg-panel p-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>Dice</Badge>
          <Badge>Limbo</Badge>
          <Badge>Crash</Badge>
          <Badge>Plinko</Badge>
          <Badge>Mines</Badge>
          <Badge>Keno</Badge>
          <Badge>Hi-Lo</Badge>
          <Badge>Coin Flip</Badge>
          <Badge>Wheel</Badge>
          <Badge>Tower</Badge>
          <Badge>Roulette</Badge>
          <Badge>Blackjack</Badge>
        </div>
        <h2 className="mt-4 text-lg font-semibold text-ink">Shared bet panel, separate game logic</h2>
        <ul className="mt-3 grid gap-2 text-sm leading-relaxed text-muted sm:grid-cols-2">
          <li>Amount with half/double/max, currency, manual/auto tabs and profit-on-win preview.</li>
          <li>Auto-bet with on-win/on-loss adjustments and stop-profit/stop-loss/max-bets.</li>
          <li>Turbo/animation toggles, sound, hotkeys, max bet/payout caps and round history.</li>
          <li>Provably fair: server seed hash committed before play, editable client seed, incrementing nonce, HMAC-SHA256 outcomes and seed rotation with previous-seed reveal.</li>
          <li>Monte-Carlo tests verify observed RTP against the documented value per game.</li>
          <li>Live bets feed with all/high-rollers/big-wins filters and a hide-my-bets privacy toggle.</li>
        </ul>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <div className="rounded-2xl border border-gold/20 bg-gold/5 p-6">
          <div className="flex items-center gap-2 text-gold">
            <Wallet className="h-4 w-4" />
            <h2 className="text-sm font-semibold">One wallet, one limits stack</h2>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            Casino bets use the same simulation wallet and the same daily loss, wager and session limits as Markets and Sports. Never offered to self-excluded or limit-flagged users.
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-panel p-6">
          <h2 className="text-sm font-semibold text-ink">Slots & live casino</h2>
          <p className="mt-1 text-xs text-muted">A GameProvider seam with a seamless-wallet pattern, a mock provider with 6–8 original demo slots and virtual dealer tables. Real aggregators are stubs, disabled by default.</p>
          <Link href="/en/help" className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary-light">
            Read the fairness and demo notes <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>
    </ContentPage>
  );
}