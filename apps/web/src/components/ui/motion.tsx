"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Flame, Sparkles, Star } from "lucide-react";
import { cn } from "@/lib/utils";

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (prefersReducedMotion() || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <noscript>
        <style>{".reveal{opacity:1!important;transform:none!important}"}</style>
      </noscript>
      <div
        ref={ref}
        style={{ transitionDelay: `${delay}ms` }}
        className={cn("reveal", visible && "reveal-in", className)}
      >
        {children}
      </div>
    </>
  );
}

export function CountUp({
  value,
  format,
  prefix = "",
  duration = 1100,
  className,
}: {
  value: number;
  format?: (n: number) => string;
  prefix?: string;
  duration?: number;
  className?: string;
}) {
  const [display, setDisplay] = useState(0);
  const displayRef = useRef(0);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setDisplay(value);
      displayRef.current = value;
      return;
    }
    // Hidden tabs pause rAF; show the real value immediately instead of 0.00.
    if (typeof document !== "undefined" && document.hidden) {
      displayRef.current = value;
      setDisplay(value);
      return;
    }
    let frame = 0;
    let fallback = 0;
    const from = displayRef.current;
    const start = performance.now();
    const done = () => {
      displayRef.current = value;
      setDisplay(value);
    };
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = from + (value - from) * eased;
      setDisplay(next);
      displayRef.current = next;
      if (progress < 1) frame = requestAnimationFrame(tick);
      else done();
    };
    frame = requestAnimationFrame(tick);
    // rAF is paused in hidden tabs and some embedded webviews. Land on the
    // final value on a timer so a balance never sits at 0.00 when the frame
    // loop does not run.
    fallback = window.setTimeout(done, duration + 100);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(fallback);
    };
  }, [value, duration]);

  return <span className={className}>{prefix}{format ? format(display) : Math.round(display).toLocaleString()}</span>;
}

export function Mascot({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("relative", className)}>
      <svg viewBox="0 0 220 220" className="h-full w-full overflow-visible">
        <defs>
          <linearGradient id="mascotBody" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#A78BFA" />
            <stop offset="100%" stopColor="#6D28D9" />
          </linearGradient>
          <linearGradient id="mascotHead" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EDE9FE" />
            <stop offset="100%" stopColor="#C4B5FD" />
          </linearGradient>
        </defs>

        <g className="animate-mascot-bob">
          <circle cx="110" cy="112" r="78" fill="rgba(124,92,255,0.12)" />
          <path
            d="M58 142c-20-6-30-24-24-44 8-26 34-38 62-34 18 3 30 14 34 30-16-4-32 2-42 14-12 14-14 30-8 44"
            fill="none"
            stroke="rgba(255,255,255,0.18)"
            strokeWidth="2"
            strokeLinecap="round"
          />

          <g className="animate-wing-left origin-[100%_100%]">
            <path
              d="M62 132c-24-2-40-18-40-40 0-22 16-38 38-40 14-1 26 8 32 22-14 2-24 12-26 26-2 12 2 22 10 28-8 10-20 14-34 8"
              fill="url(#mascotBody)"
              stroke="#4C1D95"
              strokeWidth="2"
            />
          </g>
          <g className="animate-wing-right origin-[0%_100%]">
            <path
              d="M158 132c24-2 40-18 40-40 0-22-16-38-38-40-14-1-26 8-32 22 14 2 24 12 26 26 2 12-2 22-10 28 8 10 20 14 34 8"
              fill="url(#mascotBody)"
              stroke="#4C1D95"
              strokeWidth="2"
            />
          </g>

          <ellipse cx="110" cy="142" rx="48" ry="42" fill="url(#mascotBody)" stroke="#4C1D95" strokeWidth="2" />
          <path
            d="M74 124c-10-14-8-32 8-42 12-8 28-6 36 4 8-14 24-16 36-4 16 10 18 28 8 42-16 10-34 12-52 8-16-2-28-6-36-12Z"
            fill="url(#mascotHead)"
            stroke="#A78BFA"
            strokeWidth="2"
          />
          <path d="M76 96l-12-14 18 6M144 96l12-14-18 6" stroke="#A78BFA" strokeWidth="6" strokeLinecap="round" />

          <circle cx="92" cy="104" r="15" fill="#fff" />
          <circle cx="128" cy="104" r="15" fill="#fff" />
          <circle cx="96" cy="106" r="6.5" fill="#1E1B4B" />
          <circle cx="132" cy="106" r="6.5" fill="#1E1B4B" />
          <circle cx="98" cy="103" r="2" fill="#fff" />
          <circle cx="134" cy="103" r="2" fill="#fff" />

          <g className="animate-blink" style={{ transformBox: "fill-box", transformOrigin: "center" }}>
            <path d="M84 104q8 7 16 0" fill="none" stroke="#1E1B4B" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M120 104q8 7 16 0" fill="none" stroke="#1E1B4B" strokeWidth="2.5" strokeLinecap="round" />
          </g>

          <path d="M103 122h14l-7 12Z" fill="#F5B942" stroke="#B45309" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M96 136c8 7 20 7 28 0" fill="none" stroke="#4C1D95" strokeWidth="3" strokeLinecap="round" />
          <circle cx="78" cy="128" r="7" fill="rgba(244,114,182,0.55)" />
          <circle cx="142" cy="128" r="7" fill="rgba(244,114,182,0.55)" />

          <path d="M88 184h44" stroke="#4C1D95" strokeWidth="5" strokeLinecap="round" />
          <path d="M80 184h14M126 184h14" stroke="#4C1D95" strokeWidth="4" strokeLinecap="round" />

          <g className="animate-twinkle">
            <path d="M168 58l4 10 10 4-10 4-4 10-4-10-10-4 10-4Z" fill="#FDE68A" />
            <path d="M46 74l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" fill="#A7F3D0" />
          </g>
          <circle cx="176" cy="142" r="4" fill="#F0ABFC" className="animate-twinkle" />
          <circle cx="40" cy="146" r="3" fill="#93C5FD" className="animate-twinkle" />
        </g>
      </svg>
    </div>
  );
}

type Choice = "UP" | "DOWN" | null;
type Result = "WIN" | "LOSS" | null;

export function PredictionGame({ className }: { className?: string }) {
  const [choice, setChoice] = useState<Choice>(null);
  const [result, setResult] = useState<Result>(null);
  const [move, setMove] = useState<"UP" | "DOWN" | null>(null);
  const [points, setPoints] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const play = (pick: "UP" | "DOWN") => {
    if (busy) return;
    setChoice(pick);
    setResult(null);
    setMove(null);
    setBusy(true);
    timer.current = setTimeout(() => {
      const won = Math.random() < 0.5;
      setResult(won ? "WIN" : "LOSS");
      setMove(won ? pick : pick === "UP" ? "DOWN" : "UP");
      if (won) {
        const next = streak + 1;
        setPoints((value) => value + 10);
        setStreak(next);
        setBest((value) => Math.max(value, next));
      } else {
        setStreak(0);
      }
      setBusy(false);
    }, 1250);
  };

  const reset = () => {
    setChoice(null);
    setResult(null);
    setMove(null);
    setBusy(false);
    if (timer.current) clearTimeout(timer.current);
  };

  const won = result === "WIN";
  const message = result === null
    ? "Pick a direction and watch the practice move."
    : won
      ? "Nice! The market moved your way. On a real trade, the payout would depend on the asset and expiry."
      : "Good try — the market moved the other way. On a real trade, the stake would be at risk. A plan and a small stake matter.";

  return (
    <div className={cn("rounded-3xl border border-accent/25 bg-gradient-to-br from-accent/15 via-panel to-panel p-5 shadow-glow sm:p-6", className)}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-accent">Practice round</p>
          <h3 className="mt-1 text-xl font-semibold text-ink">Guess the next move</h3>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-panel2 px-2.5 py-1 text-[10px] font-medium text-muted">
          <Sparkles className="h-3 w-3 text-gold" /> No money
        </span>
      </div>

      <div className="relative mt-4 overflow-hidden rounded-2xl border border-line bg-bg2/50 p-4">
        <div className="flex items-center justify-between text-[10px] uppercase tracking-wide text-muted">
          <span>Practice price</span>
          <span className="flex items-center gap-1.5 normal-case tracking-normal">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-up opacity-60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-up" />
            </span>
            Simulated
          </span>
        </div>
        <div className="relative mt-3 h-24 overflow-hidden rounded-xl bg-bg">
          <div className="absolute inset-x-0 top-1/2 h-px bg-line" />
          <div
            className={cn(
              "absolute top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border-2 border-white shadow-glow transition-all duration-1000 ease-out",
              move === "UP" ? "left-[68%] bg-up" : move === "DOWN" ? "left-[32%] bg-down" : "left-1/2 bg-accent",
            )}
          />
          <div className="absolute left-3 top-2 text-[10px] font-medium text-muted">Practice price</div>
          <div className="absolute right-3 top-2 text-[10px] font-medium text-muted">Simulated feed</div>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-xs text-muted">
            {result === null ? "50/50 practice guess" : won ? "You guessed it" : "Not this time"}
          </span>
          <span className={cn("tabular text-sm font-semibold", won ? "animate-pop text-up" : result === "LOSS" ? "text-down" : "text-ink")}>
            {result === "WIN" ? "+10 stars" : result === "LOSS" ? "0 stars" : "—"}
          </span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => play("UP")}
          disabled={busy}
          className="group relative overflow-hidden rounded-2xl border border-up/30 bg-up/10 px-4 py-3 text-left transition-all duration-200 hover:-translate-y-0.5 hover:bg-up/20 disabled:pointer-events-none disabled:opacity-60"
        >
          <span className="flex items-center gap-2 text-sm font-semibold text-up">
            <ArrowUp className="h-4 w-4 transition-transform group-hover:translate-y-0.5" /> Up
          </span>
          <span className="mt-1 block text-[10px] leading-snug text-muted">The price finishes higher</span>
        </button>
        <button
          type="button"
          onClick={() => play("DOWN")}
          disabled={busy}
          className="group relative overflow-hidden rounded-2xl border border-down/30 bg-down/10 px-4 py-3 text-left transition-all duration-200 hover:-translate-y-0.5 hover:bg-down/20 disabled:pointer-events-none disabled:opacity-60"
        >
          <span className="flex items-center gap-2 text-sm font-semibold text-down">
            <ArrowDown className="h-4 w-4 transition-transform group-hover:-translate-y-0.5" /> Down
          </span>
          <span className="mt-1 block text-[10px] leading-snug text-muted">The price finishes lower</span>
        </button>
      </div>

      <div className="mt-3 min-h-[44px] rounded-xl border border-line bg-bg2/40 px-3 py-2 text-[11px] leading-relaxed text-muted">
        {message}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-[11px] text-muted">
          <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 text-gold" /> {points}</span>
          <span className="inline-flex items-center gap-1">
          {streak > 0 && <Flame className="h-3.5 w-3.5 text-orange-500" />}
          Streak {streak}
        </span>
          <span>Best {best}</span>
        </div>
        <button
          type="button"
          onClick={reset}
          className="rounded-lg border border-line bg-panel2 px-2.5 py-1.5 text-[11px] font-medium text-ink transition-colors hover:border-accent/40 hover:text-accent"
        >
          New round
        </button>
      </div>
    </div>
  );
}

export function FloatingBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="absolute inset-0 bg-grid opacity-[0.35]" />
      <div className="absolute -left-24 top-8 h-72 w-72 rounded-full bg-accent/20 blur-3xl animate-float-slow" />
      <div className="absolute right-[-6rem] top-[30%] h-80 w-80 rounded-full bg-up/10 blur-3xl animate-float" />
      <div className="absolute bottom-[-10rem] left-[35%] h-80 w-80 rounded-full bg-gold/10 blur-3xl animate-float-slow" />
    </div>
  );
}