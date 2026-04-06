"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useDashboardFetch } from "./DashboardTokenProvider";

export type AgencyMode = "BUSINESS" | "AGENCY";

export type AgencyFeaturesState = {
  own_api: boolean;
  trend_intelligence: boolean;
  ad_management: boolean;
  webhooks: boolean;
  social_listening: boolean;
  agencyMode: AgencyMode;
  loaded: boolean;
};

const defaultFeatures: Omit<AgencyFeaturesState, "loaded"> = {
  own_api: false,
  trend_intelligence: false,
  ad_management: false,
  webhooks: false,
  social_listening: false,
  agencyMode: "AGENCY",
};

const FeaturesContext = createContext<AgencyFeaturesState>({
  ...defaultFeatures,
  loaded: false,
});

export function FeaturesProvider({
  children,
  /** Platform admins see all dashboard features unlocked (no agency context on /features). */
  treatAllEnabled = false,
}: {
  children: React.ReactNode;
  treatAllEnabled?: boolean;
}) {
  const apiFetch = useDashboardFetch();
  const [state, setState] = useState<AgencyFeaturesState>({
    ...defaultFeatures,
    loaded: false,
  });

  useEffect(() => {
    if (treatAllEnabled) {
      setState({
        own_api: true,
        trend_intelligence: true,
        ad_management: true,
        webhooks: true,
        social_listening: true,
        agencyMode: "AGENCY",
        loaded: true,
      });
      return;
    }

    let cancelled = false;
    const load = async (attempt: number): Promise<void> => {
      try {
        const [f, me] = (await Promise.all([
          apiFetch("/api/agency/features").then((r) => (r.ok ? r.json() : {})),
          apiFetch("/api/agency/me").then((r) => (r.ok ? r.json() : {})),
        ])) as [Record<string, unknown>, Record<string, unknown>];
        if (cancelled) return;
        const agency = (me.agency ?? {}) as Record<string, unknown>;
        const mode = agency.mode === "BUSINESS" ? "BUSINESS" : "AGENCY";
        setState({
          own_api: !!f.own_api,
          trend_intelligence: !!f.trend_intelligence,
          ad_management: !!f.ad_management,
          webhooks: !!f.webhooks,
          social_listening: !!f.social_listening,
          agencyMode: mode,
          loaded: true,
        });
      } catch {
        if (cancelled) return;
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
          return load(attempt + 1);
        }
        setState({ ...defaultFeatures, loaded: true });
      }
    };
    void load(0);
    return () => {
      cancelled = true;
    };
  }, [apiFetch, treatAllEnabled]);

  const value = useMemo(() => state, [state]);

  return <FeaturesContext.Provider value={value}>{children}</FeaturesContext.Provider>;
}

export function useFeatures(): AgencyFeaturesState {
  return useContext(FeaturesContext);
}
