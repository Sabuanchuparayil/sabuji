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
    (url: string, opts?: RequestInit) =>
      fetch(url, {
        ...opts,
        headers: { Authorization: `Bearer ${token}`, ...(opts?.headers as Record<string, string>) },
        credentials: "include",
      }),
    [token]
  );
}
