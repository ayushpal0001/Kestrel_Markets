import type { Metadata } from "next";
import { SportsBook } from "@/components/sports/sports-book";

export const metadata: Metadata = {
  title: "Sportsbook | Kestrel Markets",
  description: "Simulated sportsbook with live odds, bet slips, cash-out and settlement.",
};

export default function SportsPage() {
  return <SportsBook />;
}