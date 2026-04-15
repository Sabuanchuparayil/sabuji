"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Keeps server-rendered portal views fresh while the tab is visible (checklist, shared items, approvals).
 */
export function PortalLiveRefresh({ clientId }: { clientId: string }) {
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") {
        routerRef.current.refresh();
      }
    };
    const interval = setInterval(refresh, 30_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [clientId]);

  return null;
}
