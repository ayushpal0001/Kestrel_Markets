"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { ApiError, authApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export function LoginForm() {
  const router = useRouter();
  const params = useParams<{ lng: string }>();
  const locale = params?.lng ?? "en";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [mfaToken, setMfaToken] = useState("");
  const [code, setCode] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const result = await authApi.login({ email: email.trim().toLowerCase(), password });
      if ("mfaRequired" in result) {
        setMfaToken(result.mfaToken);
        setError("");
        return;
      }
      router.push(`/${locale}/terminal`);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not log in. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function verifyMfa(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await authApi.mfaVerify(mfaToken, code);
      router.push(`/${locale}/terminal`);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Invalid code. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (mfaToken) {
    return (
      <form onSubmit={verifyMfa} className="space-y-4">
        <div className="rounded-xl border border-gold/25 bg-gold/5 p-3 text-xs leading-relaxed text-muted">
          Multi-factor authentication is enabled for this account. Enter the 6-digit code from your authenticator app.
        </div>
        {error && <div className="text-xs text-down">{error}</div>}
        <div>
          <Label htmlFor="code" required>Authentication code</Label>
          <Input id="code" inputMode="numeric" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} placeholder="123456" autoFocus />
        </div>
        <Button type="submit" className="w-full" disabled={submitting || code.length !== 6}>
          {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Verifying…</> : "Verify and continue"}
        </Button>
        <button type="button" className="w-full text-xs text-muted hover:text-ink" onClick={() => { setMfaToken(""); setCode(""); }}>
          Back to log in
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-down/25 bg-down/5 p-3 text-xs text-down">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}
      <div>
        <Label htmlFor="email" required>Email</Label>
        <Input id="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required />
      </div>
      <div>
        <Label htmlFor="password" required>Password</Label>
        <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" required />
      </div>
      <div className="flex items-center justify-between">
        <Label className="mb-0 flex items-center gap-2 normal-case tracking-normal text-muted">
          <input id="remember" type="checkbox" className="h-4 w-4 rounded border-line" /> Remember this device
        </Label>
        <Link href={`/${locale}/forgot-password`} className="text-xs font-medium text-accent hover:underline">
          Forgot password?
        </Link>
      </div>
      <Button type="submit" className="w-full" disabled={submitting}>
        {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Logging in…</> : "Log in"}
      </Button>
      <p className="text-center text-xs text-muted">
        New to Kestrel?{" "}
        <Link href={`/${locale}/signup`} className="font-medium text-accent hover:underline">Create a free demo account</Link>
      </p>
    </form>
  );
}