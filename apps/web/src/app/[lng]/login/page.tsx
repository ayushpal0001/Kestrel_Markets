import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to your Kestrel demo account.",
};

export default function LoginPage() {
  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to continue to your simulation account. No real money is involved."
      footer={
        <p>
          New here? <Link href="/en/signup" className="font-medium text-accent hover:underline">Create a free demo account</Link>.
        </p>
      }
    >
      <LoginForm />
    </AuthShell>
  );
}