"use client";

import { createContext, useContext } from "react";
import { useAgencyMe } from "@/hooks/useAgencyMe";

interface WhiteLabelConfig {
  domain?: string;
  logoUrl?: string;
  brandName?: string;
  primaryColor?: string;
  discoveryBotName?: string;
}

interface WhiteLabelContextValue {
  brandLabel: string;
  brandLogo: string | null;
  primaryColor: string | null;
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
  const { data, loading } = useAgencyMe();

  let value: WhiteLabelContextValue;
  if (loading) {
    value = defaultConfig;
  } else {
    const cfg = data?.agency?.whiteLabelConfig as WhiteLabelConfig | undefined;
    if (cfg && typeof cfg === "object" && (cfg.brandName || cfg.logoUrl)) {
      const label = cfg.brandName ?? "Sabuji";
      value = {
        brandLabel: label,
        brandLogo: cfg.logoUrl ?? null,
        primaryColor: cfg.primaryColor ?? null,
        discoveryBotName: (cfg.discoveryBotName && String(cfg.discoveryBotName).trim()) || `${label} Advisor`,
        config: cfg,
        loading: false,
      };
    } else {
      value = { ...defaultConfig, loading: false };
    }
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWhiteLabel() {
  return useContext(Ctx);
}
