import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const variants = {
  default: "border-line bg-panel2 text-muted",
  green: "border-up/30 bg-up/10 text-up",
  red: "border-down/30 bg-down/10 text-down",
  gold: "border-gold/30 bg-gold/10 text-gold",
  blue: "border-accent/30 bg-accent/10 text-accent",
};

export function Badge({ className, variant = "default", ...props }: HTMLAttributes<HTMLSpanElement> & { variant?: keyof typeof variants }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide", variants[variant], className)} {...props} />;
}