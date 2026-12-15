"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";

const topics = ["Account", "Trading", "Payments", "Security", "Complaints", "Other"];

export function ContactForm() {
  const [form, setForm] = useState({ name: "", email: "", topic: "Account", message: "" });
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (form.name.trim().length < 2) return setError("Enter your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return setError("Enter a valid email address.");
    if (form.message.trim().length < 10) return setError("Write at least 10 characters.");
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
      setSent(true);
      setForm({ name: "", email: "", topic: "Account", message: "" });
    } catch {
      setError("Could not submit the form. Please try again.");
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
            <p className="text-sm font-semibold text-ink">Demo form completed</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              This build does not connect a mail backend, so no message was delivered. The form validated and reset successfully.
            </p>
          </div>
        </div>
        <Button variant="secondary" className="mt-3" onClick={() => setSent(false)}>Send another</Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <div className="flex items-start gap-2 rounded-xl border border-down/25 bg-down/5 p-3 text-xs text-down"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="name">Name</Label>
          <Input id="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} autoComplete="name" required />
        </div>
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} autoComplete="email" required />
        </div>
      </div>
      <div>
        <Label htmlFor="topic">Topic</Label>
        <select id="topic" value={form.topic} onChange={(event) => setForm({ ...form, topic: event.target.value })} className="h-11 w-full rounded-xl border border-line bg-panel2 px-3 text-sm text-ink">
          {topics.map((topic) => <option key={topic}>{topic}</option>)}
        </select>
      </div>
      <div>
        <Label htmlFor="message">Message</Label>
        <Textarea id="message" rows={5} value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} required />
      </div>
      <Button type="submit" disabled={submitting}>
        {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Submitting…</> : "Send message"}
      </Button>
      <p className="text-[11px] leading-relaxed text-muted">Demo environment: messages are not sent. Include your account email if you need a reply.</p>
    </form>
  );
}