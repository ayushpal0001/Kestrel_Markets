import type { Metadata } from "next";
import { LoyaltyDashboard } from "@/components/perks/loyalty-dashboard";

export const metadata: Metadata = {
  title: "Loyalty & rakeback — Kestrel Markets",
  description:
    "VIP tiers and daily rakeback on settled demo turnover. Simulated rewards credited to the demo wallet.",
};

export default function LoyaltyPage() {
  return <LoyaltyDashboard />;
}