"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AgencyData = Record<string, any> | null;

interface CacheEntry {
  data: AgencyData;
  fetchedAt: number;
}

let moduleCache: CacheEntry | null = null;
let inflightPromise: Promise<AgencyData> | null = null;

const STALE_MS = 2 * 60_000;
const INVALIDATE_EVENT = "sabuji:agency-me-invalidate";

/** Drops the cached agency (credits, plan) and makes every mounted useAgencyMe refetch. */
export function invalidateAgencyMe(): void {
  moduleCache = null;
  if (typeof window !== "undefined") window.dispatchEvent(new Event(INVALIDATE_EVENT));
}

export function useAgencyMe() {
  const apiFetch = useDashboardFetch();
  const [data, setData] = useState<AgencyData>(moduleCache?.data ?? null);
  const [loading, setLoading] = useState(!moduleCache);
  const mountedRef = useRef(true);

  const load = useCallback(async () => {
    if (moduleCache && Date.now() - moduleCache.fetchedAt < STALE_MS) {
      setData(moduleCache.data);
      setLoading(false);
      return;
    }

    if (inflightPromise) {
      const result = await inflightPromise;
      if (mountedRef.current) {
        setData(result);
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    inflightPromise = apiFetch("/api/agency/me")
      .then(async (r) => {
        if (r.ok) return r.json();
        if (r.status === 401) return undefined;
        return null;
      })
      .catch(() => null)
      .finally(() => { inflightPromise = null; });

    const result = await inflightPromise;
    if (result !== undefined) {
      moduleCache = { data: result ?? null, fetchedAt: Date.now() };
    }
    if (mountedRef.current) {
      setData(result ?? null);
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    mountedRef.current = true;
    load();
    const onInvalidate = () => { void load(); };
    window.addEventListener(INVALIDATE_EVENT, onInvalidate);
    return () => {
      mountedRef.current = false;
      window.removeEventListener(INVALIDATE_EVENT, onInvalidate);
    };
  }, [load]);

  return { data, loading };
}
