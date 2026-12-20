"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";
import { CommandPalette } from "./command-palette";
import { AppDrawer } from "./app-drawer";
import { MobileNav } from "./mobile-nav";
import { FloatingBackdrop } from "@/components/ui/motion";
import { dirFor } from "@/lib/i18n";

type DrawerTab = "chat" | "live" | "slip";

export function SiteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const locale = pathname?.startsWith("/ar") ? "ar" : "en";
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("chat");

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dirFor(locale);
  }, [locale]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((value) => !value);
      }
      if (event.key === "Escape" && paletteOpen) setPaletteOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [paletteOpen]);

  useEffect(() => {
    document.body.style.overflow = paletteOpen || drawerOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [paletteOpen, drawerOpen]);

  const openDrawer = (tab: DrawerTab) => {
    setDrawerTab(tab);
    setDrawerOpen(true);
  };

  return (
    <div className="relative flex min-h-screen flex-col bg-bg pb-16 lg:pb-0">
      <FloatingBackdrop />
      <SiteHeader locale={locale} onOpenCommand={() => setPaletteOpen((value) => !value)} onOpenDrawer={openDrawer} />
      <main className="relative z-10 flex-1">{children}</main>
      <div className="relative z-10">
        <SiteFooter locale={locale} />
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} locale={locale} />
      <AppDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} defaultTab={drawerTab} />
      <MobileNav onOpenSlip={() => openDrawer("slip")} />
    </div>
  );
}