"use client";

import { useEffect, useState } from "react";
import {
  BUSINESS_CATALOG_FALLBACK,
  BUSINESS_CATALOG_URL,
  parseBusinessCatalog,
  type BusinessCatalog,
} from "@/lib/business-product";

type State = {
  catalog: BusinessCatalog;
  loading: boolean;
  /** True when showing the built-in copy because the live feed was unavailable. */
  usingFallback: boolean;
};

/**
 * Fetched in the browser so app.sabujipro.com can price for the visitor's own region.
 * Checkout re-checks the region, so this only affects what is displayed.
 */
export function useBusinessCatalog(): State {
  const [state, setState] = useState<State>({
    catalog: BUSINESS_CATALOG_FALLBACK,
    loading: true,
    usingFallback: true,
  });

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const res = await fetch(BUSINESS_CATALOG_URL, {
          signal: controller.signal,
          headers: { Accept: "application/json" },
        });
        if (!res.ok) throw new Error(`catalog ${res.status}`);
        const parsed = parseBusinessCatalog(await res.json());
        if (!parsed) throw new Error("catalog shape changed");
        setState({ catalog: parsed, loading: false, usingFallback: false });
      } catch (error) {
        if (controller.signal.aborted) return;
        console.warn("[business-catalog] using built-in plans", error);
        setState((prev) => ({ ...prev, loading: false, usingFallback: true }));
      }
    };
    void load();
    return () => controller.abort();
  }, []);

  return state;
}
