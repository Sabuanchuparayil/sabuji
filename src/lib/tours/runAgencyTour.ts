import { agencyTourSteps, AGENCY_TOUR_STORAGE_KEY, LEGACY_AGENCY_TOUR_KEY } from "./agencyTour";

export async function runAgencyTour() {
  if (typeof window === "undefined") return;
  const [{ driver }] = await Promise.all([
    import("driver.js"),
    import("driver.js/dist/driver.css"),
  ]);
  const d = driver({
    showProgress: true,
    allowClose: true,
    steps: agencyTourSteps.filter((s) => {
      if (typeof s.element !== "string") return true;
      return !!document.querySelector(s.element);
    }),
    onDestroyStarted: () => {
      try {
        window.localStorage.setItem(AGENCY_TOUR_STORAGE_KEY, "true");
        window.localStorage.removeItem(LEGACY_AGENCY_TOUR_KEY);
      } catch {
        /* ignore */
      }
      d.destroy();
    },
  });
  d.drive();
}
