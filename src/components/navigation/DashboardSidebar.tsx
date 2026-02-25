'use client';

import Link from 'next/link';
import { Sidebar } from './Sidebar';
import { DashboardTourTrigger } from '@/components/tours/DashboardTourTrigger';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { canManageAgencyUsers } from '@/lib/agency-rbac';
import type { AgencyRole } from '@/lib/agency-rbac';

interface Props {
  isPlatformAdmin: boolean;
  agencyRole: string | null;
  signOutAction?: () => Promise<void>;
  signOutHref?: string;
}

export function DashboardSidebar({ isPlatformAdmin, agencyRole, signOutAction, signOutHref }: Props) {
  const role = agencyRole as AgencyRole | null;

  const items = [
    ...(isPlatformAdmin
      ? [{ href: '/admin', label: 'Platform Admin', icon: '\u2699\uFE0F', matchPrefix: true }]
      : []),
    { href: '/dashboard', label: 'Dashboard', icon: '\uD83D\uDCCA', matchPrefix: false },
    { href: '/dashboard/clients', label: 'Clients', icon: '\uD83D\uDCBC', dataTour: 'nav-clients', matchPrefix: true },
    ...(canManageAgencyUsers(role) || isPlatformAdmin
      ? [{ href: '/dashboard/team', label: 'Team', icon: '\uD83D\uDC65', dataTour: 'nav-team' }]
      : []),
    { href: '/dashboard/usage', label: 'Usage & billing', icon: '\uD83D\uDCCA' },
    { href: '/dashboard/settings', label: 'Settings', icon: '\u2699\uFE0F', dataTour: 'nav-settings' },
  ];

  return (
    <Sidebar
      items={items}
      brandHref="/dashboard"
      brandLabel="Sabuji"
      headerRight={<NotificationBell />}
      bottomSlot={
        <>
          <DashboardTourTrigger />
          {signOutHref ? (
            <Link href={signOutHref} className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-all">
              <span className="text-base w-5 text-center">&#x1F6AA;</span>
              <span>Sign out</span>
            </Link>
          ) : signOutAction ? (
            <form action={signOutAction}>
              <button
                type="submit"
                className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-all"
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
