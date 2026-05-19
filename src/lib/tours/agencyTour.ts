import type { DriveStep } from "driver.js";

/** Persisted when the user finishes or dismisses the guided tour. */
export const AGENCY_TOUR_STORAGE_KEY = "sabuji_tour_completed";

/** @deprecated use AGENCY_TOUR_STORAGE_KEY */
export const LEGACY_AGENCY_TOUR_KEY = "sabuji_agency_tour_done";

/** Sidebar + global dashboard navigation (matches DashboardSidebar labels). */
export const dashboardNavTourSteps: DriveStep[] = [
  {
    element: "[data-tour='nav-home']",
    popover: {
      title: "Home",
      description: "Your agency overview, quick actions, and portfolio snapshot.",
      side: "right",
      align: "start",
    },
  },
  {
    element: "[data-tour='nav-clients']",
    popover: {
      title: "Brands",
      description: "Open any brand workspace for Pulse, Strategy, Studio, and Channels.",
      side: "right",
      align: "start",
    },
  },
  {
    element: "[data-tour='nav-inbox']",
    popover: {
      title: "Inbox",
      description: "Social messages and comments from connected channels.",
      side: "right",
      align: "start",
    },
  },
  {
    element: "[data-tour='nav-channels']",
    popover: {
      title: "Channels",
      description: "Agency-wide view of platform connections across all brands.",
      side: "right",
      align: "start",
    },
  },
  {
    element: "[data-tour='create-client']",
    popover: {
      title: "Add brand",
      description: "Onboard a new brand with discovery, then manage strategy and content.",
      side: "bottom",
      align: "end",
    },
  },
  {
    element: "[data-tour='command-palette']",
    popover: {
      title: "Command palette",
      description: "Quick navigation and search — Cmd+K (Mac) or Ctrl+K (Windows).",
      side: "bottom",
      align: "center",
    },
  },
  {
    element: "[data-tour='nav-team']",
    popover: {
      title: "Team Hub",
      description: "Invite teammates and manage roles.",
      side: "right",
      align: "start",
    },
  },
  {
    element: "[data-tour='nav-settings']",
    popover: {
      title: "Settings",
      description: "Billing, API keys, webhooks, and preferences.",
      side: "right",
      align: "start",
    },
  },
];

/** Brand workspace section tabs (only on /dashboard/[clientId]/... routes). */
export const brandWorkspaceTourSteps: DriveStep[] = [
  {
    element: "[data-tour='workspace-pulse']",
    popover: {
      title: "Pulse",
      description: "Digital health score, footprint scan, and competitive signals for this brand.",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: "[data-tour='workspace-strategy']",
    popover: {
      title: "Strategy",
      description: "90-day plan, brand voice, and intelligence brief.",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: "[data-tour='workspace-studio']",
    popover: {
      title: "Studio",
      description: "Content calendar, publishing outbox, creatives, and brand vault.",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: "[data-tour='workspace-channels']",
    popover: {
      title: "Channels",
      description: "Connect accounts, run campaigns, and view analytics for this brand.",
      side: "bottom",
      align: "end",
    },
  },
];

/** @deprecated use dashboardNavTourSteps + brandWorkspaceTourSteps */
export const agencyTourSteps: DriveStep[] = [
  ...dashboardNavTourSteps,
  ...brandWorkspaceTourSteps,
];
