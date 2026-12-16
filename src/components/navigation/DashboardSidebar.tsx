'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Sidebar, type NavGroup } from './Sidebar';
import { BrandSwitcher, pushRecentBrand } from './BrandSwitcher';
import { BrandPickerDialog } from './BrandPickerDialog';
import { useUpgradeDrawer } from '@/components/ui/upgrade-drawer-context';
import type { UpgradeFeatureConfig } from '@/components/ui/upgrade-drawer-context';
import { useFeatures } from '@/app/dashboard/FeaturesProvider';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { useWhiteLabel } from '@/components/providers/WhiteLabelProvider';
import { useAgencyMe } from '@/hooks/useAgencyMe';
import { useClientsList } from '@/hooks/use-clients-list';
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

const UPGRADE_INTEL: UpgradeFeatureConfig = {
  title: 'Market Intelligence',
  description: 'Benchmarks, trend signals, and competitive insight across your industry.',
  plansHint: 'Included on plans with trend intelligence.\nUpgrade to unlock Pulse Leaderboard and intelligence dashboards.',
};

const UPGRADE_LISTENING: UpgradeFeatureConfig = {
  title: 'Social Listening',
  description: 'Track mentions, sentiment, and emerging topics across social and news.',
  plansHint: 'Available on plans with the social listening add-on.\nContact sales to enable for your workspace.',
};

const UPGRADE_WEBHOOKS: UpgradeFeatureConfig = {
  title: 'Webhooks',
  description: 'Send real-time events to your CRM, Slack, or custom endpoints.',
  plansHint: 'Unlock webhooks on the Team and Enterprise plans.',
};

const UPGRADE_ADS: UpgradeFeatureConfig = {
  title: 'Ad Manager',
  description: 'Plan, launch, and measure paid social campaigns from one place.',
  plansHint: 'Ad management is available on eligible agency plans.\nUpgrade to connect ad accounts.',
};

function CommandPaletteShortcutHint() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (sessionStorage.getItem('sabuji_cmdk_sess')) return;
    sessionStorage.setItem('sabuji_cmdk_sess', '1');
    const key = 'sabuji_dashboard_sessions';
    const n = parseInt(localStorage.getItem(key) ?? '0', 10) + 1;
    localStorage.setItem(key, String(n));
    setShow(n <= 5);
  }, []);
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPod|iPad/i.test(navigator.platform);
  return (
    <div className="flex items-center gap-0.5 shrink-0">
      <CommandPaletteTrigger />
      {show ? (
        <span
          className="hidden md:inline-block text-[10px] font-medium text-slate-500 dark:text-slate-400 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-600"
          title="Open command palette"
        >
          {mac ? '⌘K' : 'Ctrl+K'}
        </span>
      ) : null}
    </div>
  );
}

interface Props {
  isPlatformAdmin: boolean;
  agencyRole: string | null;
  permissions?: string[];
  signOutAction?: () => Promise<void>;
  signOutHref?: string;
  userName?: string | null;
  userEmail?: string | null;
}

export function DashboardSidebar({
  isPlatformAdmin,
  agencyRole,
  permissions,
  signOutAction,
  signOutHref,
  userName,
  userEmail,
}: Props) {
  const apiFetch = useDashboardFetch();
  const pathname = usePathname();
  const router = useRouter();
  const [brandPickerOpen, setBrandPickerOpen] = useState(false);
  const { brandLabel, brandLogo } = useWhiteLabel();
  const features = useFeatures();
  const upgrade = useUpgradeDrawer();
  const { data: agencyMe } = useAgencyMe();
  const { data: brandsList = [] } = useClientsList(false, { enabled: features.loaded });
  const [inboxUnread, setInboxUnread] = useState(0);

  const m = pathname?.match(/^\/dashboard\/([^/]+)/);
  const seg1 = m?.[1];
  const clientIdFromPath = seg1 && !DASHBOARD_STATIC_SEGMENTS.has(seg1) ? seg1 : null;

  useEffect(() => {
    let cancelled = false;
    const q = clientIdFromPath ? `?clientId=${encodeURIComponent(clientIdFromPath)}` : '';

    const loadUnread = () => {
      void apiFetch(`/api/social/inbox/unread-count${q}`)
        .then((r) => (r.ok ? r.json() : { count: 0 }))
        .then((d: { count?: number }) => {
          if (!cancelled) setInboxUnread(typeof d.count === "number" ? d.count : 0);
        })
        .catch(() => {
          if (!cancelled) setInboxUnread(0);
        });
    };

    const delay = () => (typeof document !== "undefined" && document.hidden ? 120_000 : 30_000);

    let pollTimer: ReturnType<typeof setTimeout> | null = null;
    const clearPoll = () => {
      if (pollTimer) clearTimeout(pollTimer);
      pollTimer = null;
    };
    const armPoll = () => {
      clearPoll();
      const tick = () => {
        loadUnread();
        pollTimer = setTimeout(tick, delay());
      };
      pollTimer = setTimeout(tick, delay());
    };

    loadUnread();

    let es: EventSource | null = null;
    try {
      es = new EventSource(`/api/social/events/stream${q}`);
    } catch {
      armPoll();
    }

    if (es) {
      es.onopen = () => {
        clearPoll();
      };
      es.onmessage = (ev) => {
        try {
          const d = JSON.parse(ev.data) as { type?: string; count?: number };
          if (d.type === "inbox_update" && typeof d.count === "number" && !cancelled) {
            setInboxUnread(d.count);
          }
        } catch {
          /* ignore malformed */
        }
      };
      es.onerror = () => {
        try {
          es?.close();
        } catch {
          /* ignore */
        }
        es = null;
        if (!cancelled) armPoll();
      };
    }

    const onVis = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") loadUnread();
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      cancelled = true;
      clearPoll();
      document.removeEventListener("visibilitychange", onVis);
      try {
        es?.close();
      } catch {
        /* ignore */
      }
    };
  }, [apiFetch, clientIdFromPath]);

  const intelLocked = features.loaded && !features.trend_intelligence;
  const listeningLocked = features.loaded && !features.social_listening;
  const webhooksLocked = features.loaded && !features.webhooks;
  const adsLocked = features.loaded && !features.ad_management;
  const multiClient = !features.loaded || features.maxClients === null || features.maxClients > 1;
  const soloMode = features.loaded && !multiClient;

  const canTeam = isPlatformAdmin || (agencyRole != null && agencyRole !== 'AGENCY_VIEWER');
  const singleBrandId = !multiClient && brandsList[0]?.id ? brandsList[0].id : null;
  const brandPath = singleBrandId ? `/dashboard/${encodeURIComponent(singleBrandId)}` : null;
  const createPostBrandId =
    clientIdFromPath ?? (brandsList.length === 1 && brandsList[0]?.id ? brandsList[0].id : null);
  const createPostHref = createPostBrandId
    ? `/dashboard/${encodeURIComponent(createPostBrandId)}/studio`
    : null;
  const createPostIcon =
    'M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z';
  const canBilling = isPlatformAdmin || hasUiPermission(permissions, 'settings.billing');
  const canApiInterface = isPlatformAdmin || hasUiPermission(permissions, 'settings.api_keys');

  const agency = agencyMe?.agency;
  const credits = agency?.credits;
  const creditExempt = agency?.creditExempt === true;
  const showCreditPill = canBilling && agency && !creditExempt && typeof credits === 'number';

  const groups: NavGroup[] = [
    ...(isPlatformAdmin
      ? [
          {
            label: 'Admin',
            items: [
              {
                href: '/admin',
                label: 'Platform admin',
                tooltip: 'Platform-wide settings, partners, and system configuration',
                iconPath:
                  'M11.49 3.17c.325-1.168 1.99-1.168 2.314 0a1.724 1.724 0 002.573 1.01c1.04-.6 2.217.58 1.616 1.619a1.724 1.724 0 001.007 2.574c1.168.325 1.168 1.99 0 2.314a1.724 1.724 0 00-1.01 2.573c.6 1.04-.58 2.217-1.619 1.616a1.724 1.724 0 00-2.574 1.007c-.325 1.168-1.99 1.168-2.314 0a1.724 1.724 0 00-2.573-1.01c-1.04.6-2.217-.58-1.616-1.619a1.724 1.724 0 00-1.007-2.574c-1.168-.325-1.168-1.99 0-2.314a1.724 1.724 0 001.01-2.573c-.6-1.04.58-2.217 1.619-1.616.996.575 2.269.061 2.573-1.01zM12.75 12a.75.75 0 11-1.5 0 .75.75 0 011.5 0z',
                matchPrefix: true,
                fullPage: true,
              },
            ],
          },
        ]
      : []),
    {
      label: soloMode ? 'My Brand' : 'Home',
      items: [
        {
          href: '/dashboard',
          label: soloMode ? 'Overview' : 'Home',
          tooltip: soloMode ? 'Your brand dashboard' : 'Agency overview and getting started',
          iconPath: 'M3 3v18h18M7 14l3-3 2 2 5-5',
          matchPrefix: false,
          dataTour: 'nav-home',
        },
        {
          href: '/dashboard/inbox',
          label: 'Inbox',
          tooltip: 'Social messages and comments from connected channels',
          iconPath:
            'M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z',
          matchPrefix: true,
          badgeCount: inboxUnread,
          dataTour: 'nav-inbox',
        },
        ...(multiClient
          ? [
              {
                href: '/dashboard/clients',
                label: 'Brands',
                tooltip: 'Manage brand workspaces and open Pulse, Studio, and Channels',
                iconPath: 'M3 21V7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v12H3z',
                dataTour: 'nav-clients',
                matchPrefix: true,
                matchFn: (p: string) =>
                  p.startsWith('/dashboard/clients') ||
                  /^\/dashboard\/[^/]+/.test(p) &&
                    !['inbox','channels','library','intelligence','listening','ads','team','usage','notifications','api-settings','webhooks','referrals','support','settings','welcome'].some((s) =>
                      p.startsWith(`/dashboard/${s}`),
                    ),
              },
            ]
          : []),
        ...(soloMode && brandPath
          ? [
              {
                href: `${brandPath}/studio`,
                label: 'Create Post',
                tooltip: 'Generate AI content and images for your brand',
                iconPath:
                  'M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z',
                matchPrefix: true,
                dataTour: 'nav-create-post',
              },
              {
                href: `${brandPath}/channels`,
                label: 'My Channels',
                tooltip: 'Connect and manage your social accounts',
                iconPath:
                  'M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1',
                matchPrefix: true,
              },
              {
                href: `${brandPath}/pulse`,
                label: 'Health Score',
                tooltip: "See your brand's digital presence score",
                iconPath: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z',
                matchPrefix: true,
              },
            ]
          : []),
      ],
    },
    ...(!soloMode ? [{
      label: 'Create',
      collapsible: true,
      items: [
        createPostHref
          ? {
              href: createPostHref,
              label: 'Create post',
              tooltip: 'Open Studio for this brand',
              iconPath: createPostIcon,
              matchPrefix: true,
            }
          : {
              href: '/dashboard/clients',
              label: 'Create post',
              tooltip: 'Choose a brand, then open Studio',
              iconPath: createPostIcon,
              onSelect: () => setBrandPickerOpen(true),
            },
        ...(brandPath
          ? [
              {
                href: `${brandPath}/studio`,
                label: 'Content Studio',
                tooltip: 'Content calendar, AI generation, and publish outbox',
                iconPath:
                  'M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z',
                matchPrefix: true,
              },
              {
                href: `${brandPath}/channels/campaign-planner`,
                label: 'Campaign Planner',
                tooltip: 'AI campaign plans and scheduled post batches',
                iconPath:
                  'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
                matchPrefix: true,
              },
            ]
          : []),
        {
          href: '/dashboard/channels',
          label: 'Channels',
          tooltip: 'Agency-wide view of social platform connections',
          iconPath:
            'M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1',
          matchPrefix: true,
          dataTour: 'nav-channels',
        },
        {
          href: '/dashboard/library',
          label: 'Media Library',
          tooltip: 'Images, videos, and creatives across all brands',
          iconPath: 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z',
          matchPrefix: true,
        },
      ],
    }] : []),
    ...(!soloMode ? [{
      label: 'Intelligence',
      collapsible: true,
      items: [
        {
          href: '/dashboard/intelligence',
          label: 'Market Intelligence',
          tooltip: 'Industry benchmarks, trends, and competitive insight',
          iconPath:
            'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z',
          matchPrefix: false,
          locked: intelLocked,
          ...(intelLocked ? { lockedFeature: UPGRADE_INTEL } : {}),
        },
        {
          href: '/dashboard/intelligence/leaderboard',
          label: 'Pulse Leaderboard',
          tooltip: 'Compare brand Pulse scores across your portfolio',
          iconPath: 'M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z',
          matchPrefix: true,
          locked: intelLocked,
          ...(intelLocked ? { lockedFeature: UPGRADE_INTEL } : {}),
        },
        {
          href: '/dashboard/listening',
          label: 'Social Listening',
          tooltip: 'Track mentions, sentiment, and topics across social and news',
          iconPath:
            'M5.636 18.364a9 9 0 010-12.728m12.728 12.728a9 9 0 000-12.728m-9.9 2.828a5 5 0 010 7.072m7.072-7.072a5 5 0 010 7.072M12 12h.01',
          matchPrefix: true,
          locked: listeningLocked,
          ...(listeningLocked ? { lockedFeature: UPGRADE_LISTENING } : {}),
        },
        ...(isPlatformAdmin || agencyRole != null
          ? [
              {
                href: '/dashboard/ads',
                label: 'Ad Manager',
                tooltip: 'Plan and manage paid social campaigns',
                iconPath:
                  'M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z',
                matchPrefix: true,
                locked: adsLocked,
                ...(adsLocked ? { lockedFeature: UPGRADE_ADS } : {}),
              },
            ]
          : []),
      ],
    }] : []),
    {
      label: 'Account',
      collapsible: true,
      items: [
        ...(canTeam
          ? [
              {
                href: '/dashboard/team',
                label: 'Team Hub',
                tooltip: 'Invite agency teammates and manage roles',
                iconPath:
                  'M17 21v-2a4 4 0 00-4-4H7a4 4 0 00-4 4v2m18 0v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75M13 7a4 4 0 11-8 0 4 4 0 018 0z',
                dataTour: 'nav-team',
              },
            ]
          : []),
        ...(canBilling
          ? [
              {
                href: '/dashboard/usage',
                label: 'Billing & Plans',
                tooltip: 'Subscription, credits, plans, and add-ons',
                iconPath:
                  'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z',
              },
            ]
          : []),
        {
          href: '/dashboard/notifications',
          label: 'Notifications',
          tooltip: 'Alerts for publishing, approvals, and system events',
          iconPath:
            'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9',
          matchPrefix: true,
        },
        ...(canApiInterface
          ? [
              {
                href: isPlatformAdmin ? '/admin/api-settings' : '/dashboard/api-settings',
                label: 'API Keys',
                tooltip: 'API keys and integration credentials',
                iconPath: 'M17 8l4 4m0 0l-4 4m4-4H3',
              },
            ]
          : []),
        ...(agencyRole != null
          ? [
              {
                href: '/dashboard/webhooks',
                label: 'Webhooks',
                tooltip: 'Send real-time events to external systems',
                iconPath:
                  'M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1',
                locked: webhooksLocked,
                ...(webhooksLocked ? { lockedFeature: UPGRADE_WEBHOOKS } : {}),
              },
            ]
          : []),
        ...(!isPlatformAdmin
          ? [
              {
                href: '/dashboard/referrals',
                label: 'Referrals',
                tooltip: 'Refer other agencies and earn rewards',
                iconPath:
                  'M12 3v18m0-18a4 4 0 014 4v1a4 4 0 01-4 4m0-9a4 4 0 00-4 4v1a4 4 0 004 4m0 0a4 4 0 014 4v1a4 4 0 01-4 4m0-9a4 4 0 00-4 4v1a4 4 0 004 4',
              },
            ]
          : []),
        {
          href: '/dashboard/support',
          label: 'Support',
          tooltip: 'Help articles and support tickets',
          iconPath:
            'M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
          matchPrefix: true,
        },
        {
          href: '/dashboard/settings',
          label: 'Settings',
          tooltip: 'Workspace preferences and account settings',
          iconPath:
            'M11.49 3.17c.325-1.168 1.99-1.168 2.314 0a1.724 1.724 0 002.573 1.01c1.04-.6 2.217.58 1.616 1.619a1.724 1.724 0 001.007 2.574c1.168.325 1.168 1.99 0 2.314a1.724 1.724 0 00-1.01 2.573c.6 1.04-.58 2.217-1.619 1.616a1.724 1.724 0 00-2.574 1.007c-.325 1.168-1.99 1.168-2.314 0a1.724 1.724 0 00-2.573-1.01c-1.04.6-2.217-.58-1.616-1.619a1.724 1.724 0 00-1.007-2.574c-1.168-.325-1.168-1.99 0-2.314a1.724 1.724 0 001.01-2.573c-.6-1.04.58-2.217 1.619-1.616.996.575 2.269.061 2.573-1.01z',
          dataTour: 'nav-settings',
        },
      ],
    },
  ].filter((g) => g.items.length > 0);

  const mobileBottomItems = [
    {
      href: '/dashboard',
      label: 'Home',
      tooltip: 'Agency overview and getting started',
      iconPath: 'M3 3v18h18M7 14l3-3 2 2 5-5',
    },
    {
      href: '/dashboard/inbox',
      label: 'Inbox',
      tooltip: 'Social messages and comments',
      iconPath:
        'M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z',
      matchPrefix: true,
      badgeCount: inboxUnread,
    },
    ...(multiClient
      ? [
          {
            href: '/dashboard/clients',
            label: 'Brands',
            tooltip: 'Manage brand workspaces',
            iconPath: 'M3 21V7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v12H3z',
            matchPrefix: true,
            matchFn: (p: string) =>
              p.startsWith('/dashboard/clients') ||
              /^\/dashboard\/[^/]+/.test(p) &&
                !['inbox','channels','library','intelligence','listening','ads','team','usage','notifications','api-settings','webhooks','referrals','support','settings','welcome'].some((s) =>
                  p.startsWith(`/dashboard/${s}`),
                ),
          },
        ]
      : []),
    {
      href: '/dashboard/settings',
      label: 'Settings',
      tooltip: 'Workspace preferences',
      iconPath:
        'M11.49 3.17c.325-1.168 1.99-1.168 2.314 0a1.724 1.724 0 002.573 1.01c1.04-.6 2.217.58 1.616 1.619a1.724 1.724 0 001.007 2.574c1.168.325 1.168 1.99 0 2.314a1.724 1.724 0 00-1.01 2.573c.6 1.04-.58 2.217-1.619 1.616a1.724 1.724 0 00-2.574 1.007c-.325 1.168-1.99 1.168-2.314 0a1.724 1.724 0 00-2.573-1.01c-1.04.6-2.217-.58-1.616-1.619a1.724 1.724 0 00-1.007-2.574c-1.168-.325-1.168-1.99 0-2.314a1.724 1.724 0 001.01-2.573c-.6-1.04.58-2.217 1.619-1.616.996.575 2.269.061 2.573-1.01z',
    },
  ];

  return (
    <>
    <Sidebar
      groups={groups}
      onLockedItemClick={(cfg) => upgrade.open(cfg)}
      topSlot={
        <>
          <BrandSwitcher />
          {showCreditPill ? (
            <Link
              href="/dashboard/usage"
              className="flex items-center justify-center gap-1.5 px-3 py-1.5 mb-2 mx-1 rounded-lg text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-200 border border-indigo-100 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition"
              title="View usage and billing"
            >
              <span>Credits:</span>
              <span>{credits}</span>
            </Link>
          ) : null}
          {multiClient ? (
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
          ) : null}
        </>
      }
      brandHref="/dashboard"
      brandLabel={brandLabel}
      brandLogo={brandLogo}
      headerRight={
        <div className="flex items-center gap-0.5">
          <CommandPaletteShortcutHint />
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
    <BrandPickerDialog
      open={brandPickerOpen}
      brands={brandsList}
      onClose={() => setBrandPickerOpen(false)}
      onPick={(id) => {
        pushRecentBrand(id);
        setBrandPickerOpen(false);
        router.push(`/dashboard/${encodeURIComponent(id)}/studio`);
      }}
    />
    </>
  );
}
