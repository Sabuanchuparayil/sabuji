import { portalTourSteps, PORTAL_TOUR_STORAGE_KEY } from "./portalTour";
import { resolveVisibleTourSteps } from "./visible-tour-target";

export async function runPortalTour() {
  if (typeof window === "undefined") return;
  const [{ driver }] = await Promise.all([
    import("driver.js"),
    import("driver.js/dist/driver.css"),
  ]);
  const steps = resolveVisibleTourSteps(portalTourSteps);
  if (steps.length === 0) return;
  const d = driver({
    showProgress: true,
    popoverOffset: 14,
    steps,
    onHighlightStarted: (element) => {
      if (element instanceof HTMLElement && element.id !== "driver-dummy-element") {
        element.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    },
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
