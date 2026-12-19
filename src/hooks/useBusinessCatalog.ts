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
 * Fetched in the browser from the Social OS catalog. Zone pricing is suspended,
 * so only the worldwide Zone A list is shown. A regional feed is ignored.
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
        if (parsed.zone !== "A") throw new Error("catalog zone is not the launch price");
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
