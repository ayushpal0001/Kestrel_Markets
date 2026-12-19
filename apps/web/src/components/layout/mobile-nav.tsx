"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, BookOpen, Gamepad2, Trophy, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

type Tab = "markets" | "sports" | "casino" | "slip" | "account";

const items: { id: Tab; label: string; href: string | null; icon: typeof BarChart3 }[] = [
  { id: "markets", label: "Markets", href: "/markets", icon: BarChart3 },
  { id: "sports", label: "Sports", href: "/sports", icon: Trophy },
  { id: "casino", label: "Casino", href: "/casino", icon: Gamepad2 },
  { id: "slip", label: "Slip", href: null, icon: BookOpen },
  { id: "account", label: "Account", href: "/account", icon: UserRound },
];

export function MobileNav({ onOpenSlip }: { onOpenSlip: () => void }) {
  const pathname = usePathname();
  const locale = pathname?.startsWith("/ar") ? "ar" : "en";

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 backdrop-blur-xl lg:hidden"
    >
      <div className="grid grid-cols-5">
        {items.map((item) => {
          const Icon = item.icon;
          if (!item.href) {
            return (
              <button
                key={item.id}
                type="button"
                onClick={onOpenSlip}
                className="flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium text-muted"
              >
                <Icon className="h-5 w-5" />
                {item.label}
              </button>
            );
          }
          const active =
            item.id === "markets"
              ? pathname?.includes("/assets") || pathname?.includes("/markets")
              : pathname?.includes(`/${locale}/${item.href}`);
          return (
            <Link
              key={item.id}
              href={`/${locale}${item.href}`}
              className={cn(
                "flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition-colors",
                active ? "text-primary-light" : "text-muted hover:text-ink",
              )}
              aria-current={active ? "page" : undefined}
            >
              <Icon className={cn("h-5 w-5", active && "text-primary-light")} />
              {item.label}
            </Link>
          );
        })}
      </div>
      <div className="h-[env(safe-area-inset-bottom)]" />
    </nav>
  );
}