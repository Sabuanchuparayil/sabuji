"use client";

import { useEffect, useCallback } from "react";
import { usePathname } from "next/navigation";
import { AGENCY_TOUR_STORAGE_KEY, LEGACY_AGENCY_TOUR_KEY } from "@/lib/tours/agencyTour";
import { runAgencyTour } from "@/lib/tours/runAgencyTour";

export function DashboardTourTrigger() {
  const pathname = usePathname();
  const runTour = useCallback(() => {
    runAgencyTour();
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (pathname?.startsWith("/dashboard/welcome")) return;
    try {
      if (
        window.localStorage.getItem(AGENCY_TOUR_STORAGE_KEY) === "true" ||
        window.localStorage.getItem(LEGACY_AGENCY_TOUR_KEY) === "true"
      ) {
        return;
      }
      const t = setTimeout(runTour, 800);
      return () => clearTimeout(t);
    } catch {
      /* no auto-run */
    }
  }, [runTour, pathname]);

  return (
    <button
      type="button"
      onClick={runTour}
      className="block w-full text-left px-3 py-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm"
    >
      Start tour
    </button>
  );
}
