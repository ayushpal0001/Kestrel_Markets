"use client";

import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { authApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export function AccountSettings() {
  const { user, refresh } = useAuth();
  const [profile, setProfile] = useState({
    name: user?.name ?? "",
    phone: "",
    locale: user?.locale ?? "en",
    currency: user?.settings.currency ?? "USD",
  });
  const [settings, setSettings] = useState({
    theme: user?.settings.theme ?? "dark",
    soundEnabled: user?.settings.soundEnabled ?? true,
    oneClickTrade: user?.settings.oneClickTrade ?? false,
    confirmations: user?.settings.confirmations ?? true,
    emailNotifications: user?.settings.emailNotifications ?? true,
    pushNotifications: user?.settings.pushNotifications ?? false,
    depositLimit: user?.settings.depositLimit ?? "",
    dailyLossLimit: user?.settings.dailyLossLimit ?? "",
    sessionReminderMin: user?.settings.sessionReminderMin ?? "",
  });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function saveProfile() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await authApi.updateProfile({
        name: profile.name,
        phone: profile.phone || undefined,
        locale: profile.locale,
        currency: profile.currency,
      });
      await refresh();
      setMessage("Profile saved.");
    } catch {
      setError("Could not save your profile.");
    } finally {
      setSaving(false);
    }
  }

  async function saveSettings() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await authApi.updateSettings({
        theme: settings.theme,
        soundEnabled: settings.soundEnabled,
        oneClickTrade: settings.oneClickTrade,
        confirmations: settings.confirmations,
        emailNotifications: settings.emailNotifications,
        pushNotifications: settings.pushNotifications,
        depositLimit: settings.depositLimit ? Number(settings.depositLimit) : null,
        dailyLossLimit: settings.dailyLossLimit ? Number(settings.dailyLossLimit) : null,
        sessionReminderMin: settings.sessionReminderMin ? Number(settings.sessionReminderMin) : null,
      });
      await refresh();
      setMessage("Preferences saved.");
    } catch {
      setError("Could not save your preferences.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Settings</h1>
        <p className="mt-1 text-sm text-muted">Profile preferences, interface options and responsible-trading limits.</p>
      </div>

      {message && <div className="rounded-xl border border-up/25 bg-up/5 p-3 text-xs text-up">{message}</div>}
      {error && <div className="rounded-xl border border-down/25 bg-down/5 p-3 text-xs text-down">{error}</div>}

      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
          <CardDescription>This information is used for your account and support correspondence.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="name">Full name</Label>
            <Input id="name" value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} />
          </div>
          <div>
            <Label htmlFor="phone">Phone (optional)</Label>
            <Input id="phone" value={profile.phone} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} placeholder="+1 555 000 0000" />
          </div>
          <div>
            <Label htmlFor="locale">Language</Label>
            <select id="locale" value={profile.locale} onChange={(event) => setProfile({ ...profile, locale: event.target.value })} className="h-11 w-full rounded-xl border border-line bg-panel2 px-3 text-sm text-ink">
              <option value="en">English</option>
              <option value="ar">Arabic (RTL scaffold)</option>
            </select>
          </div>
          <div>
            <Label htmlFor="currency">Display currency</Label>
            <Input id="currency" value={profile.currency} maxLength={3} onChange={(event) => setProfile({ ...profile, currency: event.target.value.toUpperCase() })} />
          </div>
          <div className="sm:col-span-2">
            <Badge>Email: {user?.email}</Badge> <Badge>Country: {user?.country}</Badge>
            <p className="mt-2 text-[11px] text-muted">Email and country are managed by the signup record. Contact support to change them.</p>
          </div>
          <div className="sm:col-span-2">
            <Button onClick={saveProfile} disabled={saving}>Save profile</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Trading preferences</CardTitle>
          <CardDescription>These preferences shape the terminal once it is available.</CardDescription>
        </CardHeader>
        <CardContent>
          <Switch label="Sound effects" description="Play subtle sounds for price ticks and trade events." checked={settings.soundEnabled} onChange={(value) => setSettings({ ...settings, soundEnabled: value })} />
          <Switch label="One-click trading" description="Place a trade without a confirmation dialog. Use caution." checked={settings.oneClickTrade} onChange={(value) => setSettings({ ...settings, oneClickTrade: value })} />
          <Switch label="Confirm every trade" description="Show a confirmation step before submitting. Recommended." checked={settings.confirmations} onChange={(value) => setSettings({ ...settings, confirmations: value })} />
          <Switch label="Email notifications" description="Receive transaction and security emails." checked={settings.emailNotifications} onChange={(value) => setSettings({ ...settings, emailNotifications: value })} />
          <Switch label="Push notifications" description="Enable browser push notifications where supported." checked={settings.pushNotifications} onChange={(value) => setSettings({ ...settings, pushNotifications: value })} />
          <div className="mt-2 grid gap-4 border-t border-line pt-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="depositLimit">Daily deposit limit (USD)</Label>
              <Input id="depositLimit" type="number" min="0" value={settings.depositLimit} onChange={(event) => setSettings({ ...settings, depositLimit: event.target.value })} placeholder="No limit" />
            </div>
            <div>
              <Label htmlFor="lossLimit">Daily loss limit (USD)</Label>
              <Input id="lossLimit" type="number" min="0" value={settings.dailyLossLimit} onChange={(event) => setSettings({ ...settings, dailyLossLimit: event.target.value })} placeholder="No limit" />
            </div>
            <div>
              <Label htmlFor="reminder">Session reminder (minutes)</Label>
              <Input id="reminder" type="number" min="1" max="1440" value={settings.sessionReminderMin} onChange={(event) => setSettings({ ...settings, sessionReminderMin: event.target.value })} placeholder="Off" />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button onClick={saveSettings} disabled={saving}>Save preferences</Button>
            <Badge variant="gold">Responsible trading</Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}