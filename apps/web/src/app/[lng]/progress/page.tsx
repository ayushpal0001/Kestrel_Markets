import type { Metadata } from "next";
import { ProgressDashboard } from "@/components/progress/progress-dashboard";

export const metadata: Metadata = {
  title: "Momentum — Kestrel Markets",
  description:
    "Track XP, levels, streaks, achievements and daily goals across trading, casino and sports. Simulated demo account only.",
};

export default function ProgressPage() {
  return <ProgressDashboard />;
}