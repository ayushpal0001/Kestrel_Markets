import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { VerifyEmailForm } from "@/components/auth/verify-email-form";

export const metadata: Metadata = {
  title: "Verify email",
  description: "Verify the email address on your Kestrel account.",
};

export default function VerifyEmailPage() {
  return (
    <AuthShell
      title="Verify your email"
      subtitle="Confirm the address on your account to unlock the full demo experience."
      footer={<p>Not your email? <a href="/en/signup" className="font-medium text-accent hover:underline">Create a new account</a>.</p>}
    >
      <Suspense fallback={<div className="h-32 animate-pulse rounded-xl bg-white/5" />}>
        <VerifyEmailForm />
      </Suspense>
    </AuthShell>
  );
}