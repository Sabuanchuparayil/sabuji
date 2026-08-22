import {
  brandWorkspaceTourSteps,
  dashboardNavTourSteps,
  AGENCY_TOUR_STORAGE_KEY,
  LEGACY_AGENCY_TOUR_KEY,
} from "./agencyTour";

function filterExistingSteps(steps: typeof dashboardNavTourSteps) {
  return steps.filter((s) => {
    if (typeof s.element !== "string") return true;
    return !!document.querySelector(s.element);
  });
}

const WORKSPACE_SECTIONS = new Set([
  "pulse", "strategy", "studio", "channels", "competitors", "team", "reports",
]);

const DASHBOARD_STATIC_SEGMENTS = new Set([
  "inbox", "settings", "clients", "team", "welcome", "usage", "api-settings", "library",
  "webhooks", "notifications", "referrals", "intelligence", "listening", "ads", "channels",
  "onboarding", "search", "new",
]);

/** Non-workspace pages under /dashboard/[clientId]/... (not workspace sections). */
const CLIENT_NON_WORKSPACE_SEGMENTS = new Set([
  "edit", "inbox", "analytics", "listening", "trends", "pulse-benchmark",
  "brand-blueprint", "campaigns", "error",
]);

function isBrandWorkspacePath(pathname: string): boolean {
  const m = pathname.match(/^\/dashboard\/([^/]+)(?:\/([^/]+))?/);
  if (!m) return false;
  const [, seg1, seg2] = m;
  // First segment is a known static dashboard route — not a brand workspace.
  if (DASHBOARD_STATIC_SEGMENTS.has(seg1)) return false;
  // First segment looks like a client ID. If there's a second segment, it must
  // be a valid workspace section — otherwise we're on an edit/analytics/etc. page.
  if (seg2) {
    return WORKSPACE_SECTIONS.has(seg2) && !CLIENT_NON_WORKSPACE_SEGMENTS.has(seg2);
  }
  // No second segment: any remaining path under /dashboard/[id] is the workspace root.
  return true;
}

export async function runAgencyTour() {
  if (typeof window === "undefined") return;
  const [{ driver }] = await Promise.all([
    import("driver.js"),
    import("driver.js/dist/driver.css"),
  ]);

  const onBrandPage = isBrandWorkspacePath(window.location.pathname);
  const steps = [
    ...filterExistingSteps(dashboardNavTourSteps),
    ...(onBrandPage ? filterExistingSteps(brandWorkspaceTourSteps) : []),
  ];

  if (steps.length === 0) return;

  if (window.innerWidth < 768) {
    const menuBtn = document.querySelector<HTMLButtonElement>('[aria-label="Open menu"]');
    menuBtn?.click();
  }
  document.querySelectorAll<HTMLButtonElement>('[aria-expanded="false"][id$="-toggle"]').forEach((btn) => {
    btn.click();
  });
  await new Promise((r) => window.setTimeout(r, 350));

  const d = driver({
    showProgress: true,
    allowClose: true,
    overlayOpacity: 0.55,
    stagePadding: 10,
    stageRadius: 8,
    popoverOffset: 14,
    smoothScroll: true,
    disableActiveInteraction: true,
    steps,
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
