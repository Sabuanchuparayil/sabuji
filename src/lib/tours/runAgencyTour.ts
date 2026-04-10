import { driver } from "driver.js";
import "driver.js/dist/driver.css";
import { agencyTourSteps, AGENCY_TOUR_STORAGE_KEY } from "./agencyTour";

/** Run the agency dashboard tour (driver.js). Safe to call from Help menu or tour button. */
export function runAgencyTour() {
  if (typeof window === "undefined") return;
  const d = driver({
    showProgress: true,
    steps: agencyTourSteps.filter((s) => {
      if (typeof s.element !== "string") return true;
      return !!document.querySelector(s.element);
    }),
    onDestroyStarted: () => {
      try {
        window.localStorage.setItem(AGENCY_TOUR_STORAGE_KEY, "true");
      } catch {
        /* ignore */
      }
      d.destroy();
    },
  });
  d.drive();
}
