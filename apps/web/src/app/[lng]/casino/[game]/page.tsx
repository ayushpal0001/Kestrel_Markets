import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CasinoGame } from "@/components/casino/casino-game";
import type { CasinoGameId } from "@/lib/types";
import { CrashGame } from "@/components/casino/crash-game";

export const metadata: Metadata = {
  title: "Casino game",
  description:
    "Play a provably-fair original casino game with the demo wallet. Simulation mode only.",
};

const GAMES: CasinoGameId[] = ["DICE", "LIMBO", "MINES", "PLINKO", "CRASH"];

export default async function CasinoGamePage({
  params,
}: {
  params: Promise<{ lng: string; game: string }>;
}) {
  const { game } = await params;
  const id = game.toUpperCase();
  if (!GAMES.includes(id as CasinoGameId)) notFound();
  if (id === "CRASH") return <CrashGame />;

  return <CasinoGame game={id as CasinoGameId} />;
}