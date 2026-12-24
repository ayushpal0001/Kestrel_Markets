import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Casino",
  description:
    "Original provably-fair casino games: Dice, Limbo, Mines, Plinko and Crash, plus live tables and slots, with a shared bet panel, demo wallet and verifiable seeds.",
};

const GAMES = [
  {
    slug: "dice",
    id: "DICE",
    name: "Dice",
    blurb: "Pick under or over a target from 2% to 98%. The payout is 99 divided by your win chance.",
    rtp: "99.00%",
  },
  {
    slug: "limbo",
    id: "LIMBO",
    name: "Limbo",
    blurb: "Pick a multiplier from 1.01x to 1000x. You win when the roll reaches it.",
    rtp: "99.00%",
  },
  {
    slug: "mines",
    id: "MINES",
    name: "Mines",
    blurb: "Clear up to 22 cells on a 5x5 grid while avoiding 3 to 15 buried mines.",
    rtp: "98.00%",
  },
  {
    slug: "plinko",
    id: "PLINKO",
    name: "Plinko",
    blurb: "Drop a ball down an 8-row board and land in one of 9 payout buckets.",
    rtp: "97.34%",
  },
  {
    slug: "crash",
    id: "CRASH",
    name: "Crash",
    blurb: "Set an auto cash-out. The round busts if the crash point is below it.",
    rtp: "99.00%",
  },
];

export default function CasinoLobbyPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 lg:px-8">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full border border-gold/30 bg-gold/10 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-gold">
          Originals
        </span>
        <span className="rounded-full border border-line bg-panel2 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-muted">
          Provably fair
        </span>
        <span className="rounded-full border border-line bg-panel2 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-muted">
          Simulation mode
        </span>
      </div>

      <h1 className="mt-4 text-3xl font-semibold text-ink">Original casino games</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
        Five server-authoritative games with a shared bet panel and one demo wallet. Every round is derived from an
        HMAC-SHA256 seed commitment that the client can recompute after the round.
      </p>

      <div className="mt-8">
        <Link
          href="/en/casino/live"
          className="group flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-primary/30 bg-primary/5 p-5 transition-colors hover:border-primary/50"
        >
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                New
              </span>
              <h2 className="text-base font-semibold text-ink group-hover:text-primary-light">Live tables and slots</h2>
            </div>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Three mock tables behind a provider seam, plus a live feed of recent rounds with masked player labels.
            </p>
          </div>
          <span className="text-xs font-medium text-primary-light">
            Play tables
            <span aria-hidden> →</span>
          </span>
        </Link>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {GAMES.map((game) => (
          <Link
            key={game.slug}
            href={`/en/casino/${game.slug}`}
            className="group rounded-2xl border border-line bg-panel p-5 transition-colors hover:border-primary-light/40"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-ink group-hover:text-primary-light">{game.name}</h2>
              <span className="font-mono text-xs text-muted">{game.rtp} RTP</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted">{game.blurb}</p>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-primary-light">
              Play {game.name}
              <span aria-hidden>→</span>
            </span>
          </Link>
        ))}
      </div>

      <section className="mt-10 grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="rounded-2xl border border-line bg-panel p-6">
          <h2 className="text-base font-semibold text-ink">How the fairness works</h2>
          <ol className="mt-3 space-y-3 text-sm leading-relaxed text-muted">
            <li>
              <span className="font-medium text-ink">Commit.</span> The server creates a per-player seed pair and
              publishes the SHA-256 of its server seed before you bet. The client seed and a starting nonce are
              part of the commitment.
            </li>
            <li>
              <span className="font-medium text-ink">Derive.</span> Each round uses{" "}
              <span className="font-mono text-[11px]">HMAC-SHA256(serverSeed, clientSeed + ":" + nonce)</span>. The
              game math turns that hash into the outcome. The nonce increments per round.
            </li>
            <li>
              <span className="font-medium text-ink">Reveal.</span> The settled round stores the server seed. The
              casino panel hashes it back to the committed hash, recomputes the outcome, and compares the win,
              multiplier and payout with the stored result.
            </li>
          </ol>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            Changing the client seed resets the nonce, so a new seed pair starts from nonce zero. The server never
            sees the client seed before you commit it to a round.
          </p>
        </div>

        <div className="rounded-2xl border border-gold/20 bg-gold/5 p-6">
          <h2 className="text-sm font-semibold text-ink">One wallet, simulation mode</h2>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            Bets use the same demo wallet as the markets. Real money is disabled:{" "}
            <span className="font-mono text-[11px]">REAL_MONEY_ENABLED=false</span>, balances are virtual, and every
            outcome is simulated. No cash out, deposits or withdrawals are available in this build.
          </p>
        </div>
      </section>
    </div>
  );
}