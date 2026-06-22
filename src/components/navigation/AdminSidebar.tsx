"use client";

import { Sidebar } from "./Sidebar";
import { CommandPaletteTrigger } from "@/hooks/use-command-palette";

interface Props {
  brandLabel?: string;
  brandLogo?: string | null;
  signOutAction?: () => Promise<void>;
  signOutHref?: string;
}

export function AdminSidebar({ brandLabel = "Platform", brandLogo = null, signOutAction, signOutHref }: Props) {
  const groups = [
    {
      label: 'Communications',
      items: [
        { href: "/admin/email-templates", label: "Action emails", iconPath: "M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" },
        { href: "/admin/pulse-lead-templates", label: "Pulse lead messages", iconPath: "M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" },
      ],
    },
    {
      label: 'Navigation',
      items: [
        { href: "/dashboard", label: "Pulse Dashboard", iconPath: "M3 3v18h18M7 14l3-3 2 2 5-5", matchPrefix: false, fullPage: true },
        { href: "/admin", label: "Partners", iconPath: "M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" },
        { href: "/admin/gtm-metrics", label: "GTM Metrics", iconPath: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" },
        { href: "/admin/pulse-leads", label: "Pulse Leads", iconPath: "M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" },
        { href: "/admin/platform-users", label: "Platform Users", iconPath: "M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" },
      ],
    },
    {
      label: 'Configuration',
      collapsible: true,
      items: [
        { href: "/admin/partner-types", label: "Partner Types", iconPath: "M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z" },
        { href: "/admin/plans", label: "Plans", iconPath: "M3 3v18h18M7 16V9m5 7V6m5 10v-4" },
        { href: "/admin/onboarding", label: "Onboarding Links", iconPath: "M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" },
        { href: "/admin/coupons", label: "Discount Coupons", iconPath: "M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z" },
        { href: "/admin/api-settings", label: "API & Platform", iconPath: "M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" },
        { href: "/admin/roles", label: "Roles & Permissions", iconPath: "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" },
      ],
    },
    {
      label: 'System',
      collapsible: true,
      items: [
        { href: "/admin/storage", label: "File Storage", iconPath: "M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" },
        { href: "/admin/queue-monitor", label: "Queue Monitor", iconPath: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" },
        { href: "/admin/rate-limits", label: "Rate Limits", iconPath: "M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" },
        { href: "/admin/webhooks", label: "Webhooks", iconPath: "M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" },
        { href: "/admin/notifications", label: "Notifications", iconPath: "M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" },
        { href: "/admin/health", label: "Service Health", iconPath: "M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" },
        { href: "/admin/audit-logs", label: "Audit Logs", iconPath: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" },
        { href: "/admin/cms", label: "Website CMS", iconPath: "M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" },
        { href: "/dashboard/support", label: "Support Tickets", iconPath: "M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z", fullPage: true },
      ],
    },
  ];

  const signOutButton = (
    <span className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-all">
      <span className="text-base w-5 text-center">&#x1F6AA;</span>
      <span>Sign out</span>
    </span>
  );

  return (
    <Sidebar
      groups={groups}
      brandHref="/admin"
      brandLabel={brandLabel}
      brandLogo={brandLogo}
      brandSub="Platform Admin"
      headerRight={
        <div className="flex items-center gap-0.5">
          <CommandPaletteTrigger />
        </div>
      }
      bottomSlot={
        signOutHref ? (
          <a href={signOutHref} className="block w-full">
            {signOutButton}
          </a>
        ) : signOutAction ? (
          <form action={signOutAction}>
            <button type="submit" className="w-full text-left">
              {signOutButton}
            </button>
          </form>
        ) : null
      }
    />
  );
}
