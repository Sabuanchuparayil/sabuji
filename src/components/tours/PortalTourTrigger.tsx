"use client";

import { useCallback } from "react";
import { driver } from "driver.js";
import "driver.js/dist/driver.css";
import { portalTourSteps, PORTAL_TOUR_STORAGE_KEY } from "@/lib/tours/portalTour";

export function PortalTourTrigger() {
  const runTour = useCallback(() => {
    const d = driver({
      showProgress: true,
      steps: portalTourSteps.filter((s) => {
        if (typeof s.element !== "string") return true;
        if (typeof document === "undefined") return true;
        return !!document.querySelector(s.element);
      }),
      onDestroyStarted: () => {
        if (typeof window !== "undefined") {
          try {
            window.localStorage.setItem(PORTAL_TOUR_STORAGE_KEY, "true");
          } catch {}
        }
        d.destroy();
      },
    });
    d.drive();
  }, []);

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
