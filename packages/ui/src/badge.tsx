import type { HTMLAttributes } from "react";
import { cn } from "./cn";

const variants = {
  neutral: "border-line bg-elevated text-muted",
  green: "border-up/30 bg-up/10 text-up",
  red: "border-loss/30 bg-loss/10 text-loss",
  gold: "border-gold/30 bg-gold/10 text-gold",
  violet: "border-primary/30 bg-primary/10 text-primary-light",
};

export function Badge({ className, variant = "neutral", ...props }: HTMLAttributes<HTMLSpanElement> & { variant?: keyof typeof variants }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold", variants[variant], className)} {...props} />;
}