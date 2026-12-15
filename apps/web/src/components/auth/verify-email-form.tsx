"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { ApiError, authApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export function VerifyEmailForm() {
  const params = useParams<{ lng: string }>();
  const locale = params?.lng ?? "en";
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [status, setStatus] = useState<"loading" | "verified" | "error">("loading");
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setError("This verification link is missing a token.");
      return;
    }
    let active = true;
    authApi
      .verifyEmail(token)
      .then(() => {
        if (active) setStatus("verified");
      })
      .catch((caught) => {
        if (!active) return;
        setStatus("error");
        setError(caught instanceof ApiError ? caught.message : "This verification link is invalid or has expired.");
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function resend(event: React.FormEvent) {
    event.preventDefault();
    setResending(true);
    try {
      await authApi.resendVerification(email.trim().toLowerCase());
      setError("");
      setStatus("verified");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not resend the email.");
    } finally {
      setResending(false);
    }
  }

  if (status === "loading") {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-line bg-bg/40 p-8 text-center">
        <Loader2 className="h-6 w-6 animate-spin text-accent" />
        <p className="text-sm text-muted">Verifying your email…</p>
      </div>
    );
  }

  if (status === "verified") {
    return (
      <div className="rounded-xl border border-up/25 bg-up/5 p-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-up" />
          <div>
            <p className="text-sm font-semibold text-ink">Email verified</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">Your address is confirmed. You can now access the demo account.</p>
          </div>
        </div>
        <Link href={`/${locale}/login`} className="mt-4 block">
          <Button className="w-full">Log in to your account</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 rounded-xl border border-down/25 bg-down/5 p-3 text-xs text-down">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        {error}
      </div>
      <form onSubmit={resend} className="space-y-3">
        <p className="text-xs leading-relaxed text-muted">
          Enter the email address on your account and we will send a new verification link.
        </p>
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required />
        </div>
        <Button type="submit" className="w-full" disabled={resending}>
          {resending ? <><Loader2 className="h-4 w-4 animate-spin" /> Sending…</> : "Send verification link"}
        </Button>
      </form>
      <p className="text-center text-xs text-muted">
        <Link href={`/${locale}/signup`} className="font-medium text-accent hover:underline">Create a new account</Link>
      </p>
    </div>
  );
}