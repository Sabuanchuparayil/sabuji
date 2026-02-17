'use client';

import { Sidebar } from './Sidebar';

interface Props {
  signOutAction: () => Promise<void>;
}

export function AdminSidebar({ signOutAction }: Props) {
  const items = [
    { href: '/admin', label: 'Agencies', icon: '\uD83C\uDFE2' },
    { href: '/admin/api-settings', label: 'API Settings', icon: '\uD83D\uDD11' },
    { href: '/admin/audit-logs', label: 'Audit Logs', icon: '\uD83D\uDCDD' },
    { href: '/dashboard/clients', label: 'Dashboard', icon: '\uD83D\uDCBC', matchPrefix: false },
    { href: '/', label: 'Home', icon: '\uD83C\uDFE0' },
  ];

  return (
    <Sidebar
      items={items}
      brandHref="/admin"
      brandLabel="Sabuji Admin"
      brandSub="Platform Management"
      bottomSlot={
        <form action={signOutAction}>
          <button
            type="submit"
            className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-all"
          >
            <span className="text-base w-5 text-center">&#x1F6AA;</span>
            <span>Sign out</span>
          </button>
        </form>
      }
    />
  );
}
