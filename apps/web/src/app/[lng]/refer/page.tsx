import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ContentPage } from "@/components/content/content-page";
import { ReferralDashboard } from "@/components/referrals/referral-dashboard";

export const metadata: Metadata = {
  title: "Refer & earn",
  description: "Share your Kestrel referral code. Earn a demo reward when a friend signs up and their first trade settles.",
};

export default function ReferPage() {
  return (
    <ContentPage
      locale="en"
      eyebrow="Refer & earn"
      title="Refer friends, earn demo credits"
      intro="Give a friend a $10,000 virtual start and earn a demo referral reward when their first trade settles. Everything stays in the simulation."
    >
      <ReferralDashboard />
      <div className="mt-6">
        <Link href="/en/affiliate/dashboard">
          <Button variant="secondary">View affiliate commissions</Button>
        </Link>
      </div>
    </ContentPage>
  );
}