"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";

interface WhiteLabelConfig {
  domain?: string;
  logoUrl?: string;
  brandName?: string;
  primaryColor?: string;
}

interface WhiteLabelContextValue {
  brandLabel: string;
  brandLogo: string | null;
  primaryColor: string | null;
  config: WhiteLabelConfig | null;
  loading: boolean;
}

const defaultConfig: WhiteLabelContextValue = {
  brandLabel: "Sabuji",
  brandLogo: null,
  primaryColor: null,
  config: null,
  loading: true,
};

const Ctx = createContext<WhiteLabelContextValue>(defaultConfig);

export function WhiteLabelProvider({ children }: { children: React.ReactNode }) {
  const apiFetch = useDashboardFetch();
  const [value, setValue] = useState<WhiteLabelContextValue>(defaultConfig);

  const load = useCallback(() => {
    apiFetch("/api/agency/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const cfg = data?.agency?.whiteLabelConfig as WhiteLabelConfig | undefined;
        if (cfg && typeof cfg === "object" && (cfg.brandName || cfg.logoUrl)) {
          const c = cfg as WhiteLabelConfig;
          setValue({
            brandLabel: c.brandName ?? "Sabuji",
            brandLogo: c.logoUrl ?? null,
            primaryColor: c.primaryColor ?? null,
            config: c,
            loading: false,
          });
        } else {
          setValue({ ...defaultConfig, loading: false });
        }
      })
      .catch(() => setValue({ ...defaultConfig, loading: false }));
  }, [apiFetch]);

  useEffect(() => {
    load();
  }, [load]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWhiteLabel() {
  return useContext(Ctx);
}
