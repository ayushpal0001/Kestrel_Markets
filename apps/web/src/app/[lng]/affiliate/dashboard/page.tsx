import type { Metadata } from "next";
import { AffiliateDashboard } from "@/components/perks/affiliate-dashboard";

export const metadata: Metadata = {
  title: "Affiliate commissions — Kestrel Markets",
  description:
    "Track affiliate commissions earned from referred users' simulated net revenue.",
};

export default function AffiliateDashboardPage() {
  return <AffiliateDashboard />;
}