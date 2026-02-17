"use client";

import { useEffect, useCallback } from "react";
import { driver } from "driver.js";
import "driver.js/dist/driver.css";
import { agencyTourSteps, AGENCY_TOUR_STORAGE_KEY } from "@/lib/tours/agencyTour";

export function DashboardTourTrigger() {
  const runTour = useCallback(() => {
    const d = driver({
      showProgress: true,
      steps: agencyTourSteps,
      onDestroyStarted: () => {
        if (typeof window !== "undefined") {
          try {
            window.localStorage.setItem(AGENCY_TOUR_STORAGE_KEY, "true");
          } catch {}
        }
        d.destroy();
      },
    });
    d.drive();
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (window.localStorage.getItem(AGENCY_TOUR_STORAGE_KEY) === "true") return;
      const t = setTimeout(runTour, 800);
      return () => clearTimeout(t);
    } catch {
      // no auto-run
    }
  }, [runTour]);

  return (
    <button
      type="button"
      onClick={runTour}
      className="block w-full text-left px-3 py-2 rounded-lg text-slate-600 hover:bg-slate-100 text-sm"
    >
      Start tour
    </button>
  );
}
