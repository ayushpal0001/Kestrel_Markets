"use client";

import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { authApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Copy, KeyRound, Loader2, ShieldCheck } from "lucide-react";

export function AccountSecurity() {
  const { user, refresh } = useAuth();
  const [password, setPassword] = useState({ current: "", next: "", confirm: "" });
  const [passwordError, setPasswordError] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  const [enrolling, setEnrolling] = useState(false);
  const [secret, setSecret] = useState("");
  const [otpauthUri, setOtpAuthUri] = useState("");
  const [code, setCode] = useState("");
  const [mfaError, setMfaError] = useState("");
  const [mfaMessage, setMfaMessage] = useState("");
  const [disablePassword, setDisablePassword] = useState("");
  const [disableCode, setDisableCode] = useState("");
  const [disabling, setDisabling] = useState(false);

  const enabled = Boolean(user?.mfa?.confirmedAt);

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    setPasswordError("");
    setPasswordMessage("");
    if (password.next !== password.confirm) return setPasswordError("Passwords do not match.");
    if (password.next.length < 10) return setPasswordError("Use at least 10 characters.");
    setChangingPassword(true);
    try {
      await authApi.changePassword({ currentPassword: password.current, newPassword: password.next });
      setPassword({ current: "", next: "", confirm: "" });
      setPasswordMessage("Password changed. Other sessions were signed out.");
    } catch (caught) {
      setPasswordError(caught instanceof Error ? caught.message : "Could not change the password.");
    } finally {
      setChangingPassword(false);
    }
  }

  async function beginEnrollment() {
    setEnrolling(true);
    setMfaError("");
    try {
      const result = await authApi.mfaEnroll();
      setSecret(result.secret);
      setOtpAuthUri(result.otpauthUri);
    } catch (caught) {
      setMfaError(caught instanceof Error ? caught.message : "Could not start MFA setup.");
    } finally {
      setEnrolling(false);
    }
  }

  async function confirmMfa(event: React.FormEvent) {
    event.preventDefault();
    setMfaError("");
    try {
      await authApi.mfaConfirm(code);
      setCode("");
      setSecret("");
      setOtpAuthUri("");
      setMfaMessage("Multi-factor authentication enabled.");
      await refresh();
    } catch (caught) {
      setMfaError(caught instanceof Error ? caught.message : "Invalid code.");
    }
  }

  async function disableMfa(event: React.FormEvent) {
    event.preventDefault();
    setMfaError("");
    setDisabling(true);
    try {
      await authApi.mfaDisable(disablePassword, disableCode);
      setDisablePassword("");
      setDisableCode("");
      setMfaMessage("Multi-factor authentication disabled.");
      await refresh();
    } catch (caught) {
      setMfaError(caught instanceof Error ? caught.message : "Could not disable MFA.");
    } finally {
      setDisabling(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Security</h1>
        <p className="mt-1 text-sm text-muted">Password, two-factor authentication and active sessions.</p>
      </div>

      {passwordMessage && <div className="rounded-xl border border-up/25 bg-up/5 p-3 text-xs text-up">{passwordMessage}</div>}
      {mfaMessage && <div className="rounded-xl border border-up/25 bg-up/5 p-3 text-xs text-up">{mfaMessage}</div>}

      <Card>
        <CardHeader>
          <CardTitle>Change password</CardTitle>
          <CardDescription>Use a unique password that is at least 10 characters.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={changePassword} className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="current">Current password</Label>
              <Input id="current" type="password" value={password.current} onChange={(event) => setPassword({ ...password, current: event.target.value })} autoComplete="current-password" required />
            </div>
            <div>
              <Label htmlFor="next">New password</Label>
              <Input id="next" type="password" value={password.next} onChange={(event) => setPassword({ ...password, next: event.target.value })} autoComplete="new-password" required />
            </div>
            <div>
              <Label htmlFor="confirm">Confirm new password</Label>
              <Input id="confirm" type="password" value={password.confirm} onChange={(event) => setPassword({ ...password, confirm: event.target.value })} autoComplete="new-password" required />
            </div>
            <div className="sm:col-span-3">
              {passwordError && <p className="mb-2 text-xs text-down">{passwordError}</p>}
              <Button type="submit" disabled={changingPassword}>
                {changingPassword ? <><Loader2 className="h-4 w-4 animate-spin" /> Updating…</> : "Update password"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Two-factor authentication</CardTitle>
              <CardDescription>Protect your account with a 6-digit authenticator code.</CardDescription>
            </div>
            <Badge variant={enabled ? "green" : "default"}>{enabled ? "Enabled" : "Not enabled"}</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {!enabled ? (
            <div>
              <p className="text-sm text-muted">Add an authenticator app to receive time-based codes. You will need the 6-digit code to complete setup.</p>
              {!secret ? (
                <Button onClick={beginEnrollment} disabled={enrolling}>
                  {enrolling ? <><Loader2 className="h-4 w-4 animate-spin" /> Preparing…</> : <><KeyRound className="h-4 w-4" /> Set up authenticator</>}
                </Button>
              ) : (
                <div className="mt-4 space-y-3 rounded-xl border border-line bg-bg/40 p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="rounded-lg border border-dashed border-line p-3 text-center">
                      <p className="text-[10px] uppercase tracking-wide text-muted">Secret</p>
                      <p className="tabular text-xs font-medium text-ink">{secret}</p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-muted">Or add this URI manually:</p>
                      <p className="mt-1 break-all text-[11px] text-accent">{otpauthUri}</p>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => navigator.clipboard.writeText(secret)}>
                      <Copy className="h-4 w-4" /> Copy
                    </Button>
                  </div>
                  <form onSubmit={confirmMfa} className="flex flex-col gap-3 sm:flex-row">
                    <div className="sm:flex-1">
                      <Label htmlFor="mfa-code">6-digit code</Label>
                      <Input id="mfa-code" inputMode="numeric" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} placeholder="123456" required />
                    </div>
                    <Button type="submit" className="sm:self-end">Activate MFA</Button>
                  </form>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start gap-2 rounded-xl border border-up/25 bg-up/5 p-3 text-xs text-up">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                MFA is enabled. Codes are generated by your authenticator app.
              </div>
              <form onSubmit={disableMfa} className="grid gap-3 border-t border-line pt-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                <div>
                  <Label htmlFor="disable-password">Account password</Label>
                  <Input id="disable-password" type="password" value={disablePassword} onChange={(event) => setDisablePassword(event.target.value)} autoComplete="current-password" required />
                </div>
                <div>
                  <Label htmlFor="disable-code">Current 6-digit code</Label>
                  <Input id="disable-code" inputMode="numeric" maxLength={6} value={disableCode} onChange={(event) => setDisableCode(event.target.value.replace(/\D/g, ""))} required />
                </div>
                <Button type="submit" variant="danger" disabled={disabling}>
                  {disabling ? <><Loader2 className="h-4 w-4 animate-spin" /> Disabling…</> : "Disable MFA"}
                </Button>
              </form>
            </div>
          )}
          {mfaError && <p className="text-xs text-down">{mfaError}</p>}
        </CardContent>
      </Card>
    </div>
  );
}