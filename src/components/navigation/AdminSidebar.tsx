'use client';

import { Sidebar } from './Sidebar';

interface Props {
  signOutAction?: () => Promise<void>;
  signOutHref?: string;
}

export function AdminSidebar({ signOutAction, signOutHref }: Props) {
  const items = [
    { href: '/dashboard', label: 'Pulse Dashboard', icon: '\uD83D\uDCCA', matchPrefix: false, fullPage: true },
    { href: '/admin', label: 'Partners', icon: '\uD83C\uDFE2' },
    { href: '/admin/partner-types', label: 'Partner Types', icon: '\uD83C\uDFF7\uFE0F' },
    { href: '/admin/plans', label: 'Plans', icon: '\uD83D\uDCC8' },
    { href: '/admin/onboarding', label: 'Onboarding Links', icon: '\uD83D\uDD17' },
    { href: '/admin/api-settings', label: 'API Settings', icon: '\uD83D\uDD11' },
    { href: '/admin/roles', label: 'Roles & Permissions', icon: '\uD83D\uDD10' },
    { href: '/admin/notifications', label: 'Notifications', icon: '\uD83D\uDD14' },
    { href: '/admin/audit-logs', label: 'Audit Logs', icon: '\uD83D\uDCDD' },
    { href: '/dashboard/support', label: 'Support Tickets', icon: '\uD83C\uDFAB', fullPage: true },
  ];

  const signOutButton = (
    <span className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-all">
      <span className="text-base w-5 text-center">&#x1F6AA;</span>
      <span>Sign out</span>
    </span>
  );

  return (
    <Sidebar
      items={items}
      brandHref="/admin"
      brandLabel="Sabuji"
      brandSub="Platform Admin"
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
