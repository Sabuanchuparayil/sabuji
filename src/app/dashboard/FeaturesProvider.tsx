"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useDashboardFetch } from "./DashboardTokenProvider";

export type AgencyFeaturesState = {
  own_api: boolean;
  trend_intelligence: boolean;
  ad_management: boolean;
  marketplace: boolean;
  webhooks: boolean;
  api_access?: boolean;
  loaded: boolean;
};

const defaultFeatures: Omit<AgencyFeaturesState, "loaded"> = {
  own_api: false,
  trend_intelligence: false,
  ad_management: false,
  marketplace: false,
  webhooks: false,
  api_access: false,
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
        marketplace: true,
        webhooks: true,
        api_access: true,
        loaded: true,
      });
      return;
    }

    let cancelled = false;
    apiFetch("/api/agency/features")
      .then((r) => (r.ok ? r.json() : {}))
      .then((f: Record<string, boolean>) => {
        if (cancelled) return;
        setState({
          own_api: !!f.own_api,
          trend_intelligence: !!f.trend_intelligence,
          ad_management: !!f.ad_management,
          marketplace: !!f.marketplace,
          webhooks: !!f.webhooks,
          api_access: !!f.api_access,
          loaded: true,
        });
      })
      .catch(() => {
        if (!cancelled) {
          setState({ ...defaultFeatures, loaded: true });
        }
      });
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
