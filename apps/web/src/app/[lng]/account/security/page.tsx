import type { Metadata } from "next";
import { AccountShell } from "@/components/account/account-shell";
import { AccountSecurity } from "@/components/account/account-security";

export const metadata: Metadata = {
  title: "Security",
  description: "Manage your password, two-factor authentication and active sessions.",
};

export default function SecurityPage() {
  return (
    <AccountShell>
      <AccountSecurity />
    </AccountShell>
  );
}