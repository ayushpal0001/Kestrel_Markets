import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function AccordionItem({ title, children, defaultOpen = false }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details className="group border-b border-line" open={defaultOpen}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-sm font-medium text-ink marker:hidden">
        <span>{title}</span>
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-line bg-panel2 text-muted transition-transform group-open:rotate-45">
          <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5" aria-hidden="true">
            <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </span>
      </summary>
      <div className="pb-5 pr-1 text-sm leading-relaxed text-muted">{children}</div>
    </details>
  );
}