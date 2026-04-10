"use client";

import { useEffect, useCallback } from "react";
import { PORTAL_TOUR_STORAGE_KEY } from "@/lib/tours/portalTour";
import { runPortalTour } from "@/lib/tours/runPortalTour";

export function PortalTourTrigger() {
  const runTour = useCallback(() => {
    runPortalTour();
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (window.localStorage.getItem(PORTAL_TOUR_STORAGE_KEY) === "true") return;
      const t = setTimeout(runTour, 800);
      return () => clearTimeout(t);
    } catch {
      /* no auto-run */
    }
  }, [runTour]);

  return (
    <button
      type="button"
      onClick={runTour}
      className="px-3 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100 text-sm font-medium border border-slate-200 hover:border-slate-300"
    >
      Start tour
    </button>
  );
}
