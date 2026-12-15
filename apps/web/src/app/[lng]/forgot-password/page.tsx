import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = {
  title: "Forgot password",
  description: "Request a password reset link for your Kestrel account.",
};

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter the email on your account and we will send a reset link."
      footer={<p>Remember your password? <a href="/en/login" className="font-medium text-accent hover:underline">Log in</a>.</p>}
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}