import type { DriveStep } from "driver.js";

/** Persisted when the user finishes or dismisses the guided tour. */
export const AGENCY_TOUR_STORAGE_KEY = "sabuji_tour_completed";

/** @deprecated use AGENCY_TOUR_STORAGE_KEY */
export const LEGACY_AGENCY_TOUR_KEY = "sabuji_agency_tour_done";

export const agencyTourSteps: DriveStep[] = [
  {
    element: "[data-tour='nav-clients']",
    popover: {
      title: "Brands",
      description: "View and manage all your brands here.",
      side: "right",
      align: "start",
    },
  },
  {
    element: "[data-tour='create-client']",
    popover: {
      title: "Add New Brand",
      description: "Onboard a new brand here. You will go through discovery and then manage strategy and content.",
      side: "bottom",
      align: "end",
    },
  },
  {
    element: "[data-tour='workspace-pulse']",
    popover: {
      title: "Pulse",
      description: "Digital health and footprint signals for each brand.",
      side: "bottom",
      align: "center",
    },
  },
  {
    element: "[data-tour='workspace-strategy']",
    popover: {
      title: "Strategy",
      description: "90-day plan, brand voice, and intelligence brief live under Strategy.",
      side: "bottom",
      align: "center",
    },
  },
  {
    element: "[data-tour='workspace-studio']",
    popover: {
      title: "Studio",
      description: "Content calendar, drafts, scheduling, and creative tools.",
      side: "bottom",
      align: "center",
    },
  },
  {
    element: "[data-tour='workspace-channels']",
    popover: {
      title: "Channels",
      description: "Connect accounts, campaigns, and analytics for each brand.",
      side: "bottom",
      align: "center",
    },
  },
  {
    element: "[data-tour='command-palette']",
    popover: {
      title: "Command palette",
      description: "Open search and quick navigation with Cmd+K (Mac) or Ctrl+K (Windows).",
      side: "bottom",
      align: "center",
    },
  },
  {
    element: "[data-tour='nav-team']",
    popover: {
      title: "Team",
      description: "Invite and manage team members and their roles.",
      side: "right",
      align: "start",
    },
  },
  {
    element: "[data-tour='nav-settings']",
    popover: {
      title: "Settings",
      description: "Billing, API, webhooks, and account preferences.",
      side: "right",
      align: "start",
    },
  },
];
