"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";

interface WhiteLabelConfig {
  domain?: string;
  logoUrl?: string;
  brandName?: string;
  primaryColor?: string;
  /** Discovery chat assistant display name (falls back to "{brandName} Advisor") */
  discoveryBotName?: string;
}

interface WhiteLabelContextValue {
  brandLabel: string;
  brandLogo: string | null;
  primaryColor: string | null;
  /** Name shown in 90-day discovery chat instead of "AI marketing strategist" */
  discoveryBotName: string;
  config: WhiteLabelConfig | null;
  loading: boolean;
}

const defaultConfig: WhiteLabelContextValue = {
  brandLabel: "Sabuji",
  brandLogo: null,
  primaryColor: null,
  discoveryBotName: "Sabuji Advisor",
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
          const label = c.brandName ?? "Sabuji";
          setValue({
            brandLabel: label,
            brandLogo: c.logoUrl ?? null,
            primaryColor: c.primaryColor ?? null,
            discoveryBotName: (c.discoveryBotName && String(c.discoveryBotName).trim()) || `${label} Advisor`,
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
