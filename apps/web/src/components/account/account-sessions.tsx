"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { authApi } from "@/lib/api";
import type { Session } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Monitor, Smartphone, Trash2 } from "lucide-react";

function deviceLabel(userAgent: string | null): string {
  if (!userAgent) return "Unknown device";
  if (/iphone|ipad|ipod/i.test(userAgent)) return "iPhone / iPad";
  if (/android/i.test(userAgent)) return "Android device";
  if (/mac/i.test(userAgent)) return "Mac";
  if (/windows/i.test(userAgent)) return "Windows";
  if (/linux/i.test(userAgent)) return "Linux";
  return "Browser session";
}

export function AccountSessions() {
  const { refresh } = useAuth();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [revoking, setRevoking] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setSessions(await authApi.sessions());
    } catch {
      setSessions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function revoke(id: string) {
    setRevoking(id);
    try {
      await authApi.revokeSession(id);
      await load();
      await refresh();
    } finally {
      setRevoking(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Devices & sessions</h1>
        <p className="mt-1 text-sm text-muted">Review active login sessions and revoke any device you do not recognise.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Active sessions</CardTitle>
          <CardDescription>Tokens rotate on refresh. Revoking a session ends its access immediately.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">
              <div className="h-12 animate-pulse rounded-lg bg-white/5" />
              <div className="h-12 animate-pulse rounded-lg bg-white/5" />
            </div>
          ) : sessions.length === 0 ? (
            <p className="text-sm text-muted">No sessions found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="text-[11px] uppercase tracking-wide text-muted">
                  <tr>
                    <th className="pb-2 font-medium">Device</th>
                    <th className="pb-2 font-medium">IP</th>
                    <th className="pb-2 font-medium">Last used</th>
                    <th className="pb-2 font-medium">Expires</th>
                    <th className="pb-2 font-medium">Status</th>
                    <th className="pb-2 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {sessions.map((session) => (
                    <tr key={session.id}>
                      <td className="py-3">
                        <div className="flex items-center gap-2">
                          {session.current ? <Monitor className="h-4 w-4 text-accent" /> : <Smartphone className="h-4 w-4 text-muted" />}
                          <span>{deviceLabel(session.userAgent)}</span>
                          {session.current && <Badge variant="blue">Current</Badge>}
                        </div>
                      </td>
                      <td className="tabular text-muted">{session.ip ?? "—"}</td>
                      <td className="text-muted">{new Date(session.lastUsedAt).toLocaleString()}</td>
                      <td className="text-muted">{new Date(session.expiresAt).toLocaleDateString()}</td>
                      <td>
                        <Badge variant={session.revokedAt ? "default" : "green"}>{session.revokedAt ? "Revoked" : "Active"}</Badge>
                      </td>
                      <td className="text-right">
                        <Button variant="ghost" size="sm" disabled={session.current || revoking !== null} onClick={() => revoke(session.id)}>
                          {revoking === session.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />} Revoke
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Security tips</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted">
            <li>Use a unique password and enable 2FA on your account.</li>
            <li>Revoke sessions you do not recognise, then change your password.</li>
            <li>Refresh tokens rotate automatically; keeping this device logged in is optional.</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}