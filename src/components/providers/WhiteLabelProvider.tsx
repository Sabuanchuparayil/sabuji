"use client";

import { createContext, useContext, useMemo } from "react";
import { useAgencyMe } from "@/hooks/useAgencyMe";
import type { ServerBranding } from "@/lib/server-branding";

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

function platformDefaultsValue(pd: ServerBranding | undefined): Omit<WhiteLabelContextValue, "loading" | "config"> {
  const name = pd?.name?.trim() || "Platform";
  return {
    brandLabel: name,
    brandLogo: pd?.logoUrl?.trim() || null,
    primaryColor: pd?.primaryColor?.trim() || null,
    discoveryBotName: `${name} Advisor`,
  };
}

const defaultConfig: WhiteLabelContextValue = {
  brandLabel: "Platform",
  brandLogo: null,
  primaryColor: null,
  discoveryBotName: "Assistant",
  config: null,
  loading: true,
};

const Ctx = createContext<WhiteLabelContextValue>(defaultConfig);

export function WhiteLabelProvider({
  children,
  platformDefaults,
}: {
  children: React.ReactNode;
  platformDefaults?: ServerBranding;
}) {
  const { data, loading } = useAgencyMe();
  const pd = platformDefaultsValue(platformDefaults);

  const value = useMemo<WhiteLabelContextValue>(() => {
    if (loading) {
      return { ...defaultConfig, brandLabel: pd.brandLabel, brandLogo: pd.brandLogo, primaryColor: pd.primaryColor, discoveryBotName: pd.discoveryBotName };
    }
    const cfg = data?.agency?.whiteLabelConfig as WhiteLabelConfig | undefined;
    if (cfg && typeof cfg === "object" && (cfg.brandName || cfg.logoUrl)) {
      const label = cfg.brandName ?? pd.brandLabel;
      return {
        brandLabel: label,
        brandLogo: cfg.logoUrl ?? null,
        primaryColor: cfg.primaryColor ?? null,
        discoveryBotName:
          (cfg.discoveryBotName && String(cfg.discoveryBotName).trim()) || `${label} Advisor`,
        config: cfg,
        loading: false,
      };
    }
    return {
      brandLabel: pd.brandLabel,
      brandLogo: pd.brandLogo,
      primaryColor: pd.primaryColor,
      discoveryBotName: pd.discoveryBotName,
      config: null,
      loading: false,
    };
  }, [loading, data, pd.brandLabel, pd.brandLogo, pd.primaryColor, pd.discoveryBotName]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWhiteLabel() {
  return useContext(Ctx);
}
