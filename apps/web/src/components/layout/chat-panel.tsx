"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Loader2, MessageSquare, Send } from "lucide-react";
import { chatApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { ChatMessage, ChatRoom } from "@/lib/types";
import { cn } from "@/lib/utils";

const TONE_STYLES: Record<string, string> = {
  violet: "bg-primary/15 text-primary-light",
  green: "bg-up/15 text-up",
  gold: "bg-gold/15 text-gold",
  red: "bg-loss/15 text-loss",
};

const AVATAR_STYLES = Object.values(TONE_STYLES);

function avatarStyle(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return AVATAR_STYLES[hash % AVATAR_STYLES.length];
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function stamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString([], { month: "short", day: "2-digit" });
}

export function ChatPanel() {
  const { user } = useAuth();
  const pathname = usePathname();
  const locale = pathname.startsWith("/ar/") ? "ar" : "en";
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [activeSlug, setActiveSlug] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);

  const activeRoom = rooms.find((room) => room.slug === activeSlug) ?? null;

  useEffect(() => {
    let active = true;
    setLoadingRooms(true);
    setError("");
    chatApi
      .rooms()
      .then((data) => {
        if (!active) return;
        setRooms(data.rooms);
        setActiveSlug((current) => current ?? data.rooms[0]?.slug ?? null);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load chat rooms.");
      })
      .finally(() => {
        if (active) setLoadingRooms(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  useEffect(() => {
    if (!activeSlug) return;
    let active = true;
    setLoadingMessages(true);
    setError("");
    chatApi
      .messages(activeSlug, 50)
      .then((data) => {
        if (!active) return;
        setMessages(data.messages);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load messages.");
      })
      .finally(() => {
        if (active) setLoadingMessages(false);
      });
    return () => {
      active = false;
    };
  }, [activeSlug, reloadKey]);

  useEffect(() => {
    if (!activeSlug || sending) return;
    const timer = setInterval(async () => {
      try {
        const [roomsData, messagesData] = await Promise.all([chatApi.rooms(), chatApi.messages(activeSlug, 50)]);
        setRooms(roomsData.rooms);
        setMessages((previous) => {
          const lastId = previous.at(-1)?.id;
          const incomingId = messagesData.messages.at(-1)?.id;
          return previous.length === messagesData.messages.length && lastId === incomingId ? previous : messagesData.messages;
        });
        if (messagesData.room.unread > 0) {
          await chatApi.markRead(activeSlug).catch(() => undefined);
          const refreshed = await chatApi.rooms().catch(() => null);
          if (refreshed) setRooms(refreshed.rooms);
        }
      } catch {
        // Transient poll failures are ignored; the next tick retries.
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [activeSlug, sending, reloadKey]);

  useEffect(() => {
    const element = scrollRef.current;
    if (element && stickToBottomRef.current) element.scrollTop = element.scrollHeight;
  }, [messages, activeSlug]);

  function onScroll() {
    const element = scrollRef.current;
    if (!element) return;
    stickToBottomRef.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || sending || !activeRoom || !user) return;
    const tempId = `temp-${Date.now()}`;
    const optimistic: ChatMessage = {
      id: tempId,
      seq: -1,
      body: text,
      createdAt: new Date().toISOString(),
      mine: true,
      sender: { id: user.id, name: user.name, initials: initials(user.name) },
    };
    setMessages((previous) => [...previous, optimistic]);
    setDraft("");
    setSending(true);
    setError("");
    try {
      const saved = await chatApi.send(activeRoom.slug, text);
      setMessages((previous) => [...previous.filter((message) => message.id !== tempId), saved]);
      await chatApi.markRead(activeRoom.slug).catch(() => undefined);
      const refreshed = await chatApi.rooms().catch(() => null);
      if (refreshed) setRooms(refreshed.rooms);
    } catch (cause: unknown) {
      setMessages((previous) => previous.filter((message) => message.id !== tempId));
      setError(cause instanceof Error ? cause.message : "Could not send the message.");
    } finally {
      setSending(false);
    }
  }

  function selectRoom(slug: string) {
    if (slug === activeSlug) return;
    setActiveSlug(slug);
    setMessages([]);
    setDraft("");
    setError("");
  }

  if (!user) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-bg/50 text-muted">
          <MessageSquare className="h-5 w-5" />
        </span>
        <p className="text-sm font-semibold text-ink">Sign in to chat</p>
        <p className="text-xs leading-relaxed text-muted">This workspace is for signed-in demo accounts.</p>
        <Link href={`/${locale}/login`} className="mt-1 rounded-xl bg-primary px-3 py-2 text-[11px] font-semibold text-white">
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-line px-3 py-2 text-[10px] leading-relaxed text-muted">
        <span className="font-semibold text-gold">Demo chat.</span> Messages stay in this local simulation database.
        Moderation and slow mode arrive with the social phase.
      </div>

      {loadingRooms ? (
        <div className="space-y-2 p-3">
          {[0, 1, 2].map((index) => (
            <div key={index} className="h-8 animate-pulse rounded-full bg-white/5" />
          ))}
        </div>
      ) : (
        <div className="flex gap-1.5 overflow-x-auto border-b border-line px-3 py-2">
          {rooms.map((room) => (
            <button
              key={room.slug}
              type="button"
              onClick={() => selectRoom(room.slug)}
              aria-pressed={room.slug === activeSlug}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                room.slug === activeSlug
                  ? "border-primary/40 bg-primary/15 text-ink"
                  : "border-line bg-bg/40 text-muted hover:text-ink",
              )}
            >
              {room.name}
              {room.unread > 0 ? (
                <span className="rounded-full bg-gold px-1.5 py-0.5 text-[9px] font-semibold text-bg">{room.unread}</span>
              ) : null}
            </button>
          ))}
        </div>
      )}

      {error ? (
        <div className="mx-3 mt-2 flex items-start gap-2 rounded-xl border loss/20 bg-loss/5 p-2 text-[11px] text-loss">
          <p className="flex-1">{error}</p>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="font-semibold underline"
          >
            Retry
          </button>
        </div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {loadingMessages && messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-muted">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <MessageSquare className="h-7 w-7 text-muted/60" />
            <p className="text-xs font-semibold text-ink">No messages yet</p>
            <p className="max-w-[240px] text-[11px] leading-relaxed text-muted">
              {activeRoom ? `Be the first to say something in ${activeRoom.name}.` : "Choose a room to get started."}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5" role="log" aria-live="polite">
            {messages.map((message) => (
              <div key={message.id} className={cn("flex gap-2", message.mine && "flex-row-reverse")}>
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
                    message.mine ? "bg-primary/20 text-primary-light" : avatarStyle(message.sender.name),
                  )}
                >
                  {message.sender.initials}
                </span>
                <div
                  className={cn(
                    "max-w-[82%] rounded-xl border px-3 py-2",
                    message.mine ? "border-primary/30 bg-primary/10" : "border-line bg-bg/50",
                  )}
                >
                  <div className="flex items-baseline gap-2">
                    <p className={cn("text-[11px] font-semibold", message.mine ? "text-primary-light" : "text-ink")}>
                      {message.mine ? "You" : message.sender.name}
                    </p>
                    <span className="font-mono text-[10px] text-muted">{stamp(message.createdAt)}</span>
                  </div>
                  <p className="mt-0.5 whitespace-pre-wrap break-words text-xs leading-relaxed text-ink/80">{message.body}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <form onSubmit={submit} className="border-t border-line p-3">
        <div className="flex items-end gap-2">
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={activeRoom ? `Message #${activeRoom.name}` : "Message"}
            maxLength={1000}
            disabled={!activeRoom || sending}
            aria-label={`Message in ${activeRoom?.name ?? "chat"}`}
            className="min-w-0 flex-1 rounded-xl border border-line bg-bg/60 px-3 py-2 text-xs text-ink placeholder:text-muted focus:border-primary/50 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!activeRoom || sending || !draft.trim()}
            aria-label="Send message"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-white transition-opacity disabled:opacity-40"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </button>
        </div>
        <p className="mt-2 text-[10px] text-muted">Demo chat · messages are stored in the local simulation database.</p>
      </form>
    </div>
  );
}