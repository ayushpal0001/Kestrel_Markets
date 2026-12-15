import type { Metadata } from "next";
import { AccountShell } from "@/components/account/account-shell";
import { AccountSessions } from "@/components/account/account-sessions";

export const metadata: Metadata = {
  title: "Devices & sessions",
  description: "Review and revoke active Kestrel login sessions.",
};

export default function SessionsPage() {
  return (
    <AccountShell>
      <AccountSessions />
    </AccountShell>
  );
}