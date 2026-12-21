import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignupForm } from "@/components/auth/signup-form";

export const metadata: Metadata = {
  title: "Create a free demo account",
  description: "Sign up for Kestrel and get $10,000 in virtual funds to practise short-term trades.",
};

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams;

  return (
    <AuthShell
      title="Create your demo account"
      subtitle="Start with $10,000 virtual USD. No card, no real deposit, no commitment."
      footer={
        <p>
          By creating an account you agree to the Terms and acknowledge the Risk Disclosure. You must be 18 or older.
        </p>
      }
    >
      <SignupForm initialReferralCode={ref ?? ""} />
    </AuthShell>
  );
}