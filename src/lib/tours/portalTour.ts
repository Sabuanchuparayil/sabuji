import type { DriveStep } from "driver.js";

export const PORTAL_TOUR_STORAGE_KEY = "sabuji_portal_tour_done";

export const portalTourSteps: DriveStep[] = [
  {
    element: "[data-tour='portal-dashboard']",
    popover: {
      title: "Dashboard",
      description: "Overview of this client. See what’s done and what’s left to complete.",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: "[data-tour='portal-requirements']",
    popover: {
      title: "Requirements",
      description: "Share your goals, timeline, and preferred channels so we can tailor strategy and content.",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: "[data-tour='portal-social']",
    popover: {
      title: "Social handles",
      description: "Add your social media accounts so we can connect and publish.",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: "[data-tour='portal-brand']",
    popover: {
      title: "Brand & assets",
      description: "Upload logos, guidelines, and brand assets for consistent content.",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: "[data-tour='portal-shared']",
    popover: {
      title: "Strategy & shared",
      description: "Review strategy summaries and materials your partner has shared with you.",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: "[data-tour='portal-approvals']",
    popover: {
      title: "Approvals",
      description: "Approve or request changes on content before it goes live (admin role).",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: "[data-tour='portal-stakeholders']",
    popover: {
      title: "Stakeholders",
      description: "Client admins can invite other stakeholders and assign roles.",
      side: "bottom",
      align: "start",
    },
  },
];
