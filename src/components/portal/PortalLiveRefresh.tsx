"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Keeps server-rendered portal views fresh while the tab is visible (checklist, shared items, approvals).
 */
export function PortalLiveRefresh({ clientId }: { clientId: string }) {
  const router = useRouter();

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    };
    const interval = setInterval(refresh, 30_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [clientId, router]);

  return null;
}
