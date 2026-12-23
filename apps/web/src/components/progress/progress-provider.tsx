"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth";
import { progressApi } from "@/lib/api";
import type { Progress } from "@/lib/progress";

type ProgressContextValue = {
  data: Progress | null;
  loading: boolean;
  checkIn: () => Promise<Progress | null>;
  refresh: () => Promise<void>;
};

const ProgressContext = createContext<ProgressContextValue | null>(null);

export function ProgressProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [data, setData] = useState<Progress | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (silent = false) => {
      if (!user) {
        setData(null);
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      try {
        const next = await progressApi.me();
        setData(next);
      } catch (error) {
        if ((error as { status?: number })?.status === 401) setData(null);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [user],
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!user) return;
    const tick = () => {
      void load(true);
    };
    const interval = setInterval(tick, 20000);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user, load]);

  const checkIn = useCallback(async () => {
    try {
      const next = await progressApi.checkIn();
      setData(next);
      return next;
    } catch {
      return null;
    }
  }, []);

  const value = useMemo(
    () => ({ data, loading, checkIn, refresh: load }),
    [data, loading, checkIn, load],
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressContextValue {
  const context = useContext(ProgressContext);
  if (!context) throw new Error("useProgress must be used inside ProgressProvider");
  return context;
}