'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Sidebar, type NavGroup } from './Sidebar';
import { useFeatures } from '@/app/dashboard/FeaturesProvider';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { useWhiteLabel } from '@/components/providers/WhiteLabelProvider';
import { DashboardTourTrigger } from '@/components/tours/DashboardTourTrigger';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { CommandPaletteTrigger } from '@/hooks/use-command-palette';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { hasUiPermission } from '@/lib/agency-rbac';

/** First segment after /dashboard/ that is not a client-scoped area (cuid live under /dashboard/:id/...) */
const DASHBOARD_STATIC_SEGMENTS = new Set([
  'inbox', 'settings', 'clients', 'team', 'welcome', 'usage', 'api-settings', 'library',
  'webhooks', 'notifications', 'referrals', 'intelligence', 'support', 'ads', 'channels', 'listening',
  'onboarding', 'search', 'new',
]);

interface Props {
  isPlatformAdmin: boolean;
  agencyRole: string | null;
  permissions?: string[];
  signOutAction?: () => Promise<void>;
  signOutHref?: string;
  userName?: string | null;
  userEmail?: string | null;
}

export function DashboardSidebar({ isPlatformAdmin, agencyRole, permissions, signOutAction, signOutHref, userName, userEmail }: Props) {
  const apiFetch = useDashboardFetch();
  const pathname = usePathname();
  const { brandLabel, brandLogo } = useWhiteLabel();
  const features = useFeatures();
  const [inboxUnread, setInboxUnread] = useState(0);

  useEffect(() => {
    let alive = true;
    const m = pathname?.match(/^\/dashboard\/([^/]+)/);
    const seg1 = m?.[1];
    const clientIdFromPath = seg1 && !DASHBOARD_STATIC_SEGMENTS.has(seg1) ? seg1 : null;
    const q = clientIdFromPath ? `?clientId=${encodeURIComponent(clientIdFromPath)}` : '';
    const load = () => {
      void apiFetch(`/api/social/inbox/unread-count${q}`)
        .then((r) => (r.ok ? r.json() : { count: 0 }))
        .then((d: { count?: number }) => {
          if (alive) setInboxUnread(typeof d.count === 'number' ? d.count : 0);
        })
        .catch(() => {
          if (alive) setInboxUnread(0);
        });
    };
    load();
    const t = setInterval(load, 30_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [apiFetch, pathname]);
  const intelLocked = features.loaded && !features.trend_intelligence;
  const listeningLocked = features.loaded && !features.social_listening;
  const webhooksLocked = features.loaded && !features.webhooks;
  const adsLocked = features.loaded && !features.ad_management;
  const multiClient = !features.loaded || features.maxClients === null || features.maxClients > 1;

  const canTeam = isPlatformAdmin || agencyRole != null;
  const canBilling = isPlatformAdmin || hasUiPermission(permissions, "settings.billing");
  const canApiInterface = isPlatformAdmin || hasUiPermission(permissions, "settings.api_keys");

  const groups: NavGroup[] = [
    ...(isPlatformAdmin
      ? [{
        label: 'Admin',
        items: [{ href: '/admin', label: 'Platform admin', iconPath: 'M11.49 3.17c.325-1.168 1.99-1.168 2.314 0a1.724 1.724 0 002.573 1.01c1.04-.6 2.217.58 1.616 1.619a1.724 1.724 0 001.007 2.574c1.168.325 1.168 1.99 0 2.314a1.724 1.724 0 00-1.01 2.573c.6 1.04-.58 2.217-1.619 1.616a1.724 1.724 0 00-2.574 1.007c-.325 1.168-1.99 1.168-2.314 0a1.724 1.724 0 00-2.573-1.01c-1.04.6-2.217-.58-1.616-1.619a1.724 1.724 0 00-1.007-2.574c-1.168-.325-1.168-1.99 0-2.314a1.724 1.724 0 001.01-2.573c-.6-1.04.58-2.217 1.619-1.616.996.575 2.269.061 2.573-1.01zM12.75 12a.75.75 0 11-1.5 0 .75.75 0 011.5 0z', matchPrefix: true, fullPage: true }],
      }]
      : []),
    {
      label: 'Home',
      items: [
        { href: '/dashboard', label: 'Pulse Dashboard', iconPath: 'M3 3v18h18M7 14l3-3 2 2 5-5', matchPrefix: false },
        {
          href: '/dashboard/inbox',
          label: 'Inbox',
          iconPath: 'M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z',
          matchPrefix: true,
          badgeCount: inboxUnread,
        },
        ...(multiClient
          ? [{ href: '/dashboard/clients', label: 'Brands', iconPath: 'M3 21V7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v12H3z', dataTour: 'nav-clients', matchPrefix: true }]
          : []),
      ],
    },
    {
      label: 'Tools',
      collapsible: true,
      items: [
        { href: '/dashboard/channels', label: 'Connected Accounts', iconPath: 'M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1', matchPrefix: true },
        { href: '/dashboard/library', label: 'Media Library', iconPath: 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z', matchPrefix: true },
        { href: '/dashboard/intelligence', label: 'Market Intelligence', iconPath: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z', matchPrefix: false, locked: intelLocked },
        { href: '/dashboard/intelligence/leaderboard', label: 'Pulse Leaderboard', iconPath: 'M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z', matchPrefix: true, locked: intelLocked },
        { href: '/dashboard/listening', label: 'Social Listening', iconPath: 'M5.636 18.364a9 9 0 010-12.728m12.728 12.728a9 9 0 000-12.728m-9.9 2.828a5 5 0 010 7.072m7.072-7.072a5 5 0 010 7.072M12 12h.01', matchPrefix: true, locked: listeningLocked },
        ...(isPlatformAdmin || agencyRole != null
          ? [{ href: '/dashboard/ads', label: 'Ad Manager', iconPath: 'M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z', matchPrefix: true, locked: adsLocked }]
          : []),
      ],
    },
    {
      label: 'Settings',
      collapsible: true,
      items: [
        ...(canTeam
          ? [{ href: '/dashboard/team', label: 'Team Hub', iconPath: 'M17 21v-2a4 4 0 00-4-4H7a4 4 0 00-4 4v2m18 0v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75M13 7a4 4 0 11-8 0 4 4 0 018 0z', dataTour: 'nav-team' }]
          : []),
        ...(canBilling
          ? [{ href: '/dashboard/usage', label: 'Billing', iconPath: 'M3 3v18h18M7 16V9m5 7V6m5 10v-4' }]
          : []),
        { href: '/dashboard/notifications', label: 'Notifications', iconPath: 'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9', matchPrefix: true },
        ...(canApiInterface
          ? [{ href: isPlatformAdmin ? '/admin/api-settings' : '/dashboard/api-settings', label: 'API Interface', iconPath: 'M17 8l4 4m0 0l-4 4m4-4H3' }]
          : []),
        ...(agencyRole != null
          ? [{ href: '/dashboard/webhooks', label: 'Webhooks', iconPath: 'M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1', locked: webhooksLocked }]
          : []),
        ...(!isPlatformAdmin
          ? [{ href: '/dashboard/referrals', label: 'Referrals', iconPath: 'M12 3v18m0-18a4 4 0 014 4v1a4 4 0 01-4 4m0-9a4 4 0 00-4 4v1a4 4 0 004 4m0 0a4 4 0 014 4v1a4 4 0 01-4 4m0-9a4 4 0 00-4 4v1a4 4 0 004 4' }]
          : []),
        { href: '/dashboard/support', label: 'Support', iconPath: 'M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z', matchPrefix: true },
        { href: '/dashboard/settings', label: 'Settings', iconPath: 'M11.49 3.17c.325-1.168 1.99-1.168 2.314 0a1.724 1.724 0 002.573 1.01c1.04-.6 2.217.58 1.616 1.619a1.724 1.724 0 001.007 2.574c1.168.325 1.168 1.99 0 2.314a1.724 1.724 0 00-1.01 2.573c.6 1.04-.58 2.217-1.619 1.616a1.724 1.724 0 00-2.574 1.007c-.325 1.168-1.99 1.168-2.314 0a1.724 1.724 0 00-2.573-1.01c-1.04.6-2.217-.58-1.616-1.619a1.724 1.724 0 00-1.007-2.574c-1.168-.325-1.168-1.99 0-2.314a1.724 1.724 0 001.01-2.573c-.6-1.04.58-2.217 1.619-1.616.996.575 2.269.061 2.573-1.01z', dataTour: 'nav-settings' },
      ],
    },
  ].filter(g => g.items.length > 0);

  const mobileBottomItems = [
    { href: '/dashboard', label: 'Dashboard', iconPath: 'M3 3v18h18M7 14l3-3 2 2 5-5' },
    ...(multiClient
      ? [{ href: '/dashboard/clients', label: 'Brands', iconPath: 'M3 21V7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v12H3z', matchPrefix: true }]
      : []),
    { href: '/dashboard/library', label: 'Library', iconPath: 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z', matchPrefix: true },
    { href: '/dashboard/settings', label: 'Settings', iconPath: 'M11.49 3.17c.325-1.168 1.99-1.168 2.314 0a1.724 1.724 0 002.573 1.01c1.04-.6 2.217.58 1.616 1.619a1.724 1.724 0 001.007 2.574c1.168.325 1.168 1.99 0 2.314a1.724 1.724 0 00-1.01 2.573c.6 1.04-.58 2.217-1.619 1.616a1.724 1.724 0 00-2.574 1.007c-.325 1.168-1.99 1.168-2.314 0a1.724 1.724 0 00-2.573-1.01c-1.04.6-2.217-.58-1.616-1.619a1.724 1.724 0 00-1.007-2.574c-1.168-.325-1.168-1.99 0-2.314a1.724 1.724 0 001.01-2.573c-.6-1.04.58-2.217 1.619-1.616.996.575 2.269.061 2.573-1.01z' },
  ];

  return (
    <Sidebar
      groups={groups}
      topSlot={
        multiClient ? (
          <a
            href="/dashboard/clients/new"
            data-tour="create-client"
            className="font-brand flex items-center gap-2 px-3 py-2 mb-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-medium hover:opacity-95 transition"
          >
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            <span>Add brand</span>
          </a>
        ) : null
      }
      brandHref="/dashboard"
      brandLabel={brandLabel}
      brandLogo={brandLogo}
      headerRight={
        <div className="flex items-center gap-0.5">
          <CommandPaletteTrigger />
          <NotificationBell />
        </div>
      }
      user={{ name: userName, email: userEmail }}
      mobileBottomBar={mobileBottomItems}
      bottomSlot={
        <>
          <div className="flex items-center gap-1 px-3 py-1">
            <ThemeToggle />
          </div>
          <DashboardTourTrigger />
          {signOutHref ? (
            <a href={signOutHref} className="font-brand flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm text-indigo-900/70 dark:text-indigo-200/80 hover:bg-indigo-50/50 dark:hover:bg-slate-800 hover:text-indigo-700 dark:hover:text-indigo-200 transition-all">
              <span className="text-base w-5 text-center">&#x1F6AA;</span>
              <span>Sign out</span>
            </a>
          ) : signOutAction ? (
            <form action={signOutAction}>
              <button
                type="submit"
                className="font-brand flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm text-indigo-900/70 dark:text-indigo-200/80 hover:bg-indigo-50/50 dark:hover:bg-slate-800 hover:text-indigo-700 dark:hover:text-indigo-200 transition-all"
              >
                <span className="text-base w-5 text-center">&#x1F6AA;</span>
                <span>Sign out</span>
              </button>
            </form>
          ) : null}
        </>
      }
    />
  );
}
