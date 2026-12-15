import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = {
  title: "Reset password",
  description: "Choose a new password for your Kestrel account.",
};

export default function ResetPasswordPage() {
  return (
    <AuthShell
      title="Choose a new password"
      subtitle="Use at least 10 characters with a letter and a number."
      footer={<p>Issued a new link? <a href="/en/forgot-password" className="font-medium text-accent hover:underline">Request another</a>.</p>}
    >
      <Suspense fallback={<div className="h-32 animate-pulse rounded-xl bg-white/5" />}>
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}