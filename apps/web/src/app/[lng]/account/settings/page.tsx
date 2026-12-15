import type { Metadata } from "next";
import { AccountShell } from "@/components/account/account-shell";
import { AccountSettings } from "@/components/account/account-settings";

export const metadata: Metadata = {
  title: "Settings",
  description: "Manage your Kestrel profile, preferences and responsible-trading limits.",
};

export default function SettingsPage() {
  return (
    <AccountShell>
      <AccountSettings />
    </AccountShell>
  );
}