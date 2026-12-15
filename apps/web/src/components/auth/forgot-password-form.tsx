"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { ApiError, authApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export function ForgotPasswordForm() {
  const router = useRouter();
  const params = useParams<{ lng: string }>();
  const locale = params?.lng ?? "en";
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [devUrl, setDevUrl] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const result = await authApi.forgotPassword(email.trim().toLowerCase());
      setDevUrl(result.devUrl ?? null);
      setSent(true);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not send the reset request.");
    } finally {
      setSubmitting(false);
    }
  }

  if (sent) {
    return (
      <div className="rounded-xl border border-up/25 bg-up/5 p-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-up" />
          <div>
            <p className="text-sm font-semibold text-ink">Request received</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              If an account exists for {email}, you will receive a password reset link. The link expires in 60 minutes.
            </p>
          </div>
        </div>
        {devUrl && (
          <div className="mt-3 rounded-lg border border-line bg-bg/60 p-3">
            <p className="text-[11px] uppercase tracking-wide text-muted">Development reset link</p>
            <a href={devUrl} className="mt-1 block break-all text-xs font-medium text-accent hover:underline">{devUrl}</a>
          </div>
        )}
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Link className="flex-1" href={`/${locale}/login`}>
            <Button className="w-full">Back to login</Button>
          </Link>
          <button type="button" className="flex-1 rounded-xl border border-line bg-panel2 px-4 py-2.5 text-sm text-ink" onClick={() => setSent(false)}>
            Try another email
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <div className="text-xs text-down">{error}</div>}
      <div>
        <Label htmlFor="email" required>Email</Label>
        <Input id="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required />
      </div>
      <Button type="submit" className="w-full" disabled={submitting}>
        {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Sending…</> : "Send reset link"}
      </Button>
      <p className="text-center text-xs text-muted">
        Remembered it?{" "}
        <Link href={`/${locale}/login`} className="font-medium text-accent hover:underline">Log in</Link>
      </p>
      <p className="text-[11px] leading-relaxed text-muted">
        Kestrel will not reveal whether an account exists. In this simulation, the API may return a development link for testing.
      </p>
    </form>
  );
}