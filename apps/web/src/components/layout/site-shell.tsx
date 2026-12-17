"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";
import { CommandPalette } from "./command-palette";
import { AppDrawer } from "./app-drawer";
import { MobileNav } from "./mobile-nav";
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
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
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
    <div className="flex min-h-screen flex-col bg-bg pb-16 lg:pb-0">
      <SiteHeader locale={locale} onOpenCommand={() => setPaletteOpen((value) => !value)} onOpenDrawer={openDrawer} />
      <main className="flex-1">{children}</main>
      <SiteFooter locale={locale} />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} locale={locale} />
      <AppDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} defaultTab={drawerTab} />
      <MobileNav onOpenSlip={() => openDrawer("slip")} />
    </div>
  );
}