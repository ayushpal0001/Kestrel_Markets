"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { ApiError, authApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

const countries = [
  "IN", "US", "GB", "DE", "AE", "CA", "AU", "SG", "NZ", "IE", "FR", "ES", "NL", "SE", "CH",
  "JP", "HK", "ZA", "BR", "MX", "AR", "CL", "CO", "KE", "NG", "PK", "BD", "LK", "PH", "MY",
  "ID", "TR", "PL", "CZ", "AT", "FI", "DK", "NO", "PT", "GR", "HU", "RO", "IL", "KR", "CN",
  "TH", "VN", "MM", "EG", "MA", "NG", "RU", "UA", "RO",
];

function ageFromDate(value: string): number {
  const dob = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(dob.getTime())) return 0;
  const now = new Date();
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const diff = now.getUTCMonth() - dob.getUTCMonth();
  if (diff < 0 || (diff === 0 && now.getUTCDate() < dob.getUTCDate())) age -= 1;
  return age;
}

export function SignupForm({ initialReferralCode = "" }: { initialReferralCode?: string }) {
  const router = useRouter();
  const params = useParams<{ lng: string }>();
  const locale = params?.lng ?? "en";
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    country: "IN",
    dateOfBirth: "",
    acceptTerms: false,
    age18: false,
    marketingConsent: false,
    referralCode: initialReferralCode,
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [devEmail, setDevEmail] = useState<string | null>(null);
  const [referral, setReferral] = useState<{ code: string; status: string } | null>(null);
  const [done, setDone] = useState(false);

  const update = (key: string, value: string | boolean) => setForm((current) => ({ ...current, [key]: value }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");

    if (form.name.trim().length < 2) return setError("Enter your full name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return setError("Enter a valid email address.");
    if (form.password.length < 10 || !/[A-Za-z]/.test(form.password) || !/[0-9]/.test(form.password)) {
      return setError("Use at least 10 characters with a letter and a number.");
    }
    if (ageFromDate(form.dateOfBirth) < 18) return setError("You must be at least 18 years old to sign up.");
    if (!form.acceptTerms) return setError("You must accept the terms to continue.");
    if (!form.age18) return setError("You must confirm that you are 18 or older.");

    setSubmitting(true);
    try {
      const result = await authApi.register({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        country: form.country,
        dateOfBirth: form.dateOfBirth,
        acceptTerms: true,
        age18: true,
        marketingConsent: form.marketingConsent,
        referralCode: form.referralCode.trim() || undefined,
      });
      setDevEmail(result.devEmail ?? null);
      setReferral(result.referral ?? null);
      setDone(true);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not create the account. Try again.");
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
            <p className="text-sm font-semibold text-ink">Demo account created</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Your $10,000 virtual balance is ready. If email verification is enabled for your region, check your inbox to verify the address.
            </p>
          </div>
        </div>
        {devEmail && (
          <div className="mt-3 rounded-lg border border-line bg-bg/60 p-3">
            <p className="text-[11px] uppercase tracking-wide text-muted">Development verification link</p>
            <a href={devEmail} className="mt-1 block break-all text-xs font-medium text-accent hover:underline">{devEmail}</a>
          </div>
        )}
        {referral?.status === "PENDING" && (
          <div className="mt-3 rounded-lg border border-gold/30 bg-gold/10 p-3 text-xs leading-relaxed text-ink">
            Referral code saved. Your referrer will earn the demo referral reward after your first settled trade.
          </div>
        )}
        {referral?.status === "INVALID" && (
          <div className="mt-3 rounded-lg border border-line p-3 text-xs text-muted">
            That referral code was not recognised. Your demo account was created normally.
          </div>
        )}
        {referral?.status === "SELF" && (
          <div className="mt-3 rounded-lg border border-line p-3 text-xs text-muted">
            A referral code cannot be applied to your own account.
          </div>
        )}
        {referral?.status === "ALREADY" && (
          <div className="mt-3 rounded-lg border border-line p-3 text-xs text-muted">
            This account is already linked to a referral.
          </div>
        )}
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Link className="flex-1" href={`/${locale}/terminal`}>
            <Button className="w-full">Continue to demo account</Button>
          </Link>
          <Link className="flex-1" href={`/${locale}/login`}>
            <Button variant="secondary" className="w-full">Log in</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {initialReferralCode && (
        <div className="rounded-xl border border-gold/30 bg-gold/10 p-3 text-xs leading-relaxed text-ink">
          You joined with referral code <span className="font-mono font-semibold">{initialReferralCode}</span>. You can change it below if needed.
        </div>
      )}
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-down/25 bg-down/5 p-3 text-xs text-down">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="rounded-xl border border-gold/30 bg-gold/10 p-3 text-xs leading-relaxed text-ink">
        <span className="font-semibold">Under 18?</span> The trading terminal is 18+. Try the guest play-and-learn games on the{" "}
        <a className="font-medium underline" href="/en/#play">
          home page
        </a>{" "}
        instead — no account or real money needed.
      </div>

      <div>
        <Label htmlFor="name" required>Full name</Label>
        <Input id="name" autoComplete="name" value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="Alex Morgan" required />
      </div>

      <div>
        <Label htmlFor="email" required>Email</Label>
        <Input id="email" type="email" autoComplete="email" value={form.email} onChange={(event) => update("email", event.target.value)} placeholder="you@example.com" required />
      </div>

      <div>
        <Label htmlFor="referralCode">Referral code (optional)</Label>
        <Input id="referralCode" value={form.referralCode} onChange={(event) => update("referralCode", event.target.value.toUpperCase())} placeholder="ABC12345" autoComplete="off" maxLength={32} />
        <p className="mt-1 text-[11px] text-muted">Have a referral link? Paste the code from it.</p>
      </div>

      <div>
        <Label htmlFor="password" required>Password</Label>
        <Input id="password" type="password" autoComplete="new-password" value={form.password} onChange={(event) => update("password", event.target.value)} placeholder="At least 10 characters" required />
        <p className="mt-1 text-[11px] text-muted">Use 10+ characters with a letter and a number.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="country">Country</Label>
          <select id="country" value={form.country} onChange={(event) => update("country", event.target.value)} className="h-11 w-full rounded-xl border border-line bg-panel2 px-3 text-sm text-ink">
            {countries.map((code) => (
              <option key={code} value={code}>{code}</option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="dob" required>Date of birth</Label>
          <Input id="dob" type="date" value={form.dateOfBirth} onChange={(event) => update("dateOfBirth", event.target.value)} required />
        </div>
      </div>

      <div className="space-y-2 rounded-xl border border-line bg-bg/40 p-3 text-xs leading-relaxed text-muted">
        <label className="flex items-start gap-2">
          <input type="checkbox" checked={form.age18} onChange={(event) => update("age18", event.target.checked)} className="mt-0.5 h-4 w-4 rounded border-line" required />
          <span>I confirm I am 18 years of age or older.</span>
        </label>
        <label className="flex items-start gap-2">
          <input type="checkbox" checked={form.acceptTerms} onChange={(event) => update("acceptTerms", event.target.checked)} className="mt-0.5 h-4 w-4 rounded border-line" required />
          <span>I accept the Terms and acknowledge the Risk Disclosure.</span>
        </label>
        <label className="flex items-start gap-2">
          <input type="checkbox" checked={form.marketingConsent} onChange={(event) => update("marketingConsent", event.target.checked)} className="mt-0.5 h-4 w-4 rounded border-line" />
          <span>Send me occasional product updates (optional).</span>
        </label>
      </div>

      <Button type="submit" className="w-full" disabled={submitting}>
        {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Creating account…</> : "Create free demo account"}
      </Button>

      <p className="text-center text-xs text-muted">
        Already have an account?{" "}
        <Link href={`/${locale}/login`} className="font-medium text-accent hover:underline">Log in</Link>
      </p>
      <p className="text-[11px] leading-relaxed text-muted">
        By signing up you agree to the terms and confirm that this is a simulation environment with virtual funds.
      </p>
    </form>
  );
}