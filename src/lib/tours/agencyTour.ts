import type { DriveStep } from "driver.js";

export const AGENCY_TOUR_STORAGE_KEY = "sabuji_agency_tour_done";

export const agencyTourSteps: DriveStep[] = [
  {
    element: "[data-tour='nav-clients']",
    popover: {
      title: "Clients",
      description: "View and manage all your clients here.",
      side: "right",
      align: "start",
    },
  },
  {
    element: "[data-tour='create-client']",
    popover: {
      title: "Create New Client",
      description: "Onboard a new client here. You’ll go through discovery and then manage strategy and content.",
      side: "bottom",
      align: "end",
    },
  },
  {
    element: "[data-tour='nav-team']",
    popover: {
      title: "Team",
      description: "Invite and manage agency members and their roles.",
      side: "right",
      align: "start",
    },
  },
  {
    element: "[data-tour='nav-settings']",
    popover: {
      title: "Settings",
      description: "View your agency plan, credits, and app settings.",
      side: "right",
      align: "start",
    },
  },
];
