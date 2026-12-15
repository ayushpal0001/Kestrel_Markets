"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { ApiError, authApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export function ResetPasswordForm() {
  const params = useParams<{ lng: string }>();
  const locale = params?.lng ?? "en";
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!token) return setError("This reset link is invalid. Request a new one.");
    if (password.length < 10 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      return setError("Use at least 10 characters with a letter and a number.");
    }
    if (password !== confirm) return setError("Passwords do not match.");
    setSubmitting(true);
    try {
      await authApi.resetPassword(token, password);
      setDone(true);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not reset the password.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="rounded-xl border border-up/25 bg-up/5 p-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-up" />
          <div>
            <p className="text-sm font-semibold text-ink">Password updated</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">You can now log in with your new password. All previous sessions were signed out.</p>
          </div>
        </div>
        <Link href={`/${locale}/login`} className="mt-4 block">
          <Button className="w-full">Go to login</Button>
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <div className="flex items-start gap-2 rounded-xl border border-down/25 bg-down/5 p-3 text-xs text-down"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>}
      {!token && (
        <div className="rounded-xl border border-gold/25 bg-gold/5 p-3 text-xs text-gold">
          Missing reset token. <Link href={`/${locale}/forgot-password`} className="font-medium underline">Request a new link</Link>.
        </div>
      )}
      <div>
        <Label htmlFor="password" required>New password</Label>
        <Input id="password" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 10 characters" required />
      </div>
      <div>
        <Label htmlFor="confirm" required>Confirm new password</Label>
        <Input id="confirm" type="password" autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} placeholder="Repeat password" required />
      </div>
      <Button type="submit" className="w-full" disabled={submitting}>
        {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Updating…</> : "Update password"}
      </Button>
    </form>
  );
}