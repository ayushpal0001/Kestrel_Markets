import type { Metadata } from "next";
import { PromotionsDashboard } from "@/components/perks/promotions-dashboard";

export const metadata: Metadata = {
  title: "Promotions — Kestrel Markets",
  description:
    "Redeem demo promo codes for virtual wallet credits. Simulated demo offers only.",
};

export default function PromotionsPage() {
  return <PromotionsDashboard />;
}