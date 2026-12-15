import type { Metadata } from "next";
import { AccountShell } from "@/components/account/account-shell";
import { AccountOverview } from "@/components/account/account-overview";

export const metadata: Metadata = {
  title: "Demo account overview",
  description: "Your Kestrel demo balance, recent trades and ledger.",
};

export default function AccountPage() {
  return (
    <AccountShell>
      <AccountOverview />
    </AccountShell>
  );
}