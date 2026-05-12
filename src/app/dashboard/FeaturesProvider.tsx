"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useDashboardFetch } from "./DashboardTokenProvider";
import { useAgencyMe } from "@/hooks/useAgencyMe";

export type AgencyFeaturesState = {
  own_api: boolean;
  trend_intelligence: boolean;
  ad_management: boolean;
  webhooks: boolean;
  social_listening: boolean;
  maxClients: number | null;
  loaded: boolean;
};

const defaultFeatures: Omit<AgencyFeaturesState, "loaded"> = {
  own_api: false,
  trend_intelligence: false,
  ad_management: false,
  webhooks: false,
  social_listening: false,
  maxClients: 1,
};

const FeaturesContext = createContext<AgencyFeaturesState>({
  ...defaultFeatures,
  loaded: false,
});

export function FeaturesProvider({
  children,
  treatAllEnabled = false,
}: {
  children: React.ReactNode;
  treatAllEnabled?: boolean;
}) {
  const apiFetch = useDashboardFetch();
  const { data: agencyMe, loading: agencyMeLoading } = useAgencyMe();
  const agencyMeRef = useRef(agencyMe);
  agencyMeRef.current = agencyMe;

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
        maxClients: null,
        loaded: true,
      });
      return;
    }

    if (agencyMeLoading) return;

    let cancelled = false;
    const load = async (attempt: number): Promise<void> => {
      try {
        const f = (await apiFetch("/api/agency/features").then((r) => (r.ok ? r.json() : {}))) as Record<string, unknown>;
        if (cancelled) return;

        const agency = (agencyMeRef.current?.agency ?? {}) as Record<string, unknown>;
        const planLimits = (agency.planLimits ?? {}) as Record<string, unknown>;
        const mc = planLimits.maxClients;
        setState({
          own_api: !!f.own_api,
          trend_intelligence: !!f.trend_intelligence,
          ad_management: !!f.ad_management,
          webhooks: !!f.webhooks,
          social_listening: !!f.social_listening,
          maxClients: typeof mc === "number" ? mc : null,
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
  }, [apiFetch, treatAllEnabled, agencyMeLoading]);

  const value = useMemo(() => state, [state]);

  return <FeaturesContext.Provider value={value}>{children}</FeaturesContext.Provider>;
}

export function useFeatures(): AgencyFeaturesState {
  return useContext(FeaturesContext);
}
