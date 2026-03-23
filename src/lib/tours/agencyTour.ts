import type { DriveStep } from "driver.js";

export const AGENCY_TOUR_STORAGE_KEY = "sabuji_agency_tour_done";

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
      description: "Onboard a new brand here. You'll go through discovery and then manage strategy and content.",
      side: "bottom",
      align: "end",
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
      description: "View your plan, credits, API keys, and account settings.",
      side: "right",
      align: "start",
    },
  },
];
