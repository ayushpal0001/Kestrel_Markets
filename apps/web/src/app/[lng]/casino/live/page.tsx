import type { Metadata } from "next";
import { CasinoLive } from "@/components/casino/casino-live";

export const metadata: Metadata = {
  title: "Live tables and slots",
  description:
    "Play mock slots and live-style tables with the demo wallet, and watch a live feed of recent casino rounds with masked player labels.",
};

export default function CasinoLivePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 lg:px-8">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-primary">
          Tables
        </span>
        <span className="rounded-full border border-line bg-panel2 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-muted">
          Provider seam
        </span>
        <span className="rounded-full border border-line bg-panel2 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-muted">
          Simulation mode
        </span>
      </div>

      <h1 className="mt-4 text-3xl font-semibold text-ink">Live tables and slots</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
        Non-crash tables are backed by a <span className="font-mono text-[11px]">CasinoTableProvider</span>. The bundled
        mock provider is demo-only; a real slots or live-table supplier can be dropped in behind the same interface
        without changing the wallet, ledger or progress paths.
      </p>

      <div className="mt-8">
        <CasinoLive />
      </div>
    </div>
  );
}