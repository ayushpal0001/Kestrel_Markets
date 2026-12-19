import type { Metadata } from "next";
import { MarketsMarketList } from "@/components/markets/markets-market-list";

export const metadata: Metadata = {
  title: "Prediction markets",
  description:
    "Trade binary outcome markets with a central order book, server-side matching and demo settlement. Simulation mode only.",
};

export default function MarketsPage() {
  return <MarketsMarketList />;
}