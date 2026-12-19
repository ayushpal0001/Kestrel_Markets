import type { Metadata } from "next";
import { MarketDetail } from "@/components/markets/market-detail";

export const metadata: Metadata = {
  title: "Prediction market",
  description:
    "Order book, trade ticket, open orders and positions for a Kestrel Markets prediction market. Demo funds only.",
};

export default function MarketDetailPage() {
  return <MarketDetail />;
}