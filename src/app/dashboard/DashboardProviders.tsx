"use client";

import { useState, type ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { makeQueryClient } from "@/lib/query-client";
import { UpgradeDrawerProvider } from "@/components/ui/upgrade-drawer-context";

/**
 * Single QueryClient per dashboard tree (not per render) for TanStack Query.
 */
export function DashboardProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => makeQueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <UpgradeDrawerProvider>{children}</UpgradeDrawerProvider>
    </QueryClientProvider>
  );
}
