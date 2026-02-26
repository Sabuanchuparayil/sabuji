"use client";

import { createContext, useContext, useCallback } from "react";

const Ctx = createContext<string>("");

export function DashboardTokenProvider({
  token,
  children,
}: {
  token: string;
  children: React.ReactNode;
}) {
  return <Ctx.Provider value={token}>{children}</Ctx.Provider>;
}

export function useDashboardToken() {
  return useContext(Ctx);
}

/** Fetch with Authorization header for /api/clients etc. Bypasses Railway cookie issues. */
export function useDashboardFetch() {
  const token = useContext(Ctx);
  return useCallback(
    (url: string, opts?: RequestInit) => {
      const baseHeaders = (opts?.headers as Record<string, string>) ?? {};
      const headers =
        token && String(token).trim()
          ? { ...baseHeaders, Authorization: `Bearer ${token.trim()}` }
          : baseHeaders;
      return fetch(url, {
        ...opts,
        headers: Object.keys(headers).length ? headers : undefined,
        credentials: "include",
      });
    },
    [token]
  );
}
