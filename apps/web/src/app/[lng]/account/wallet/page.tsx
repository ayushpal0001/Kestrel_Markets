import type { Metadata } from "next";
import { WalletPanel } from "@/components/account/wallet-panel";
import { AccountShell } from "@/components/account/account-shell";

export const metadata: Metadata = {
  title: "Wallet & ledger",
  description: "Demo wallet balances, simulated currencies and the double-entry ledger.",
};

export default function WalletPage() {
  return (
    <AccountShell>
      <WalletPanel />
    </AccountShell>
  );
}