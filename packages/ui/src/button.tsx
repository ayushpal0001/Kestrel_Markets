import type { ButtonHTMLAttributes } from "react";
import { cn } from "./cn";

const variants = {
  primary: "bg-primary text-white hover:bg-primary-hover shadow-glow",
  secondary: "border border-line bg-elevated text-ink hover:border-white/20 hover:bg-white/5",
  ghost: "text-muted hover:bg-white/5 hover:text-ink",
  danger: "border border-loss/30 bg-loss/10 text-loss hover:bg-loss/20",
  gold: "bg-gold text-slate-950 hover:bg-amber-300",
};

const sizes = {
  sm: "px-3 py-1.5 text-xs",
  md: "px-4 py-2.5 text-sm",
  lg: "px-6 py-3.5 text-base",
};

export function buttonVariants(variant: keyof typeof variants = "primary", size: keyof typeof sizes = "md") {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 disabled:pointer-events-none disabled:opacity-50",
    variants[variant],
    sizes[size],
  );
}

export function Button({ className, variant = "primary", size = "md", type = "button", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants; size?: keyof typeof sizes }) {
  return <button type={type} className={buttonVariants(variant, size)} {...props} />;
}