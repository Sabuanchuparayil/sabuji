'use client';

import Link from 'next/link';
import { Sidebar } from './Sidebar';
import { useWhiteLabel } from '@/components/providers/WhiteLabelProvider';
import { DashboardTourTrigger } from '@/components/tours/DashboardTourTrigger';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { canManageAgencyUsers, hasUiPermission } from '@/lib/agency-rbac';
import type { AgencyRole } from '@/lib/agency-rbac';

interface Props {
  isPlatformAdmin: boolean;
  agencyRole: string | null;
  permissions?: string[];
  signOutAction?: () => Promise<void>;
  signOutHref?: string;
}

export function DashboardSidebar({ isPlatformAdmin, agencyRole, permissions, signOutAction, signOutHref }: Props) {
  const role = agencyRole as AgencyRole | null;
  const { brandLabel, brandLogo } = useWhiteLabel();

  const canTeam = isPlatformAdmin || canManageAgencyUsers(role) || hasUiPermission(permissions, "team.invite");
  const canBilling = isPlatformAdmin || hasUiPermission(permissions, "settings.billing");

  const items = [
    ...(isPlatformAdmin
      ? [{ href: '/admin', label: 'Glob Admin', icon: '\u2699\uFE0F', matchPrefix: true, fullPage: true }]
      : []),
    { href: '/dashboard', label: 'Pulse Dashboard', icon: '\uD83D\uDCCA', matchPrefix: false },
    { href: '/dashboard/clients', label: 'Brands', icon: '\uD83D\uDCBC', dataTour: 'nav-clients', matchPrefix: true },
    ...(canTeam
      ? [{ href: '/dashboard/team', label: 'Team Hub', icon: '\uD83D\uDC65', dataTour: 'nav-team' }]
      : []),
    ...(canBilling
      ? [{ href: '/dashboard/usage', label: 'Credits & Plans', icon: '\uD83D\uDCCA' }]
      : []),
    { href: '/dashboard/referrals', label: 'Referrals', icon: '\uD83C\uDF81' },
    { href: '/dashboard/settings', label: 'Settings', icon: '\u2699\uFE0F', dataTour: 'nav-settings' },
  ];

  return (
    <Sidebar
      items={items}
      brandHref="/dashboard"
      brandLabel={brandLabel}
      brandLogo={brandLogo}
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
