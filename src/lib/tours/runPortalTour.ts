import { portalTourSteps, PORTAL_TOUR_STORAGE_KEY } from "./portalTour";

export async function runPortalTour() {
  if (typeof window === "undefined") return;
  const [{ driver }] = await Promise.all([
    import("driver.js"),
    import("driver.js/dist/driver.css"),
  ]);
  const d = driver({
    showProgress: true,
    steps: portalTourSteps.filter((s) => {
      if (typeof s.element !== "string") return true;
      return !!document.querySelector(s.element);
    }),
    onDestroyStarted: () => {
      try {
        window.localStorage.setItem(PORTAL_TOUR_STORAGE_KEY, "true");
      } catch {
        /* ignore */
      }
      d.destroy();
    },
  });
  d.drive();
}
