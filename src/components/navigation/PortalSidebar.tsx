'use client';

import { Sidebar } from './Sidebar';
import { PortalTourTrigger } from '@/components/tours/PortalTourTrigger';

interface Props {
  signOutAction: () => Promise<void>;
}

export function PortalSidebar({ signOutAction }: Props) {
  const items = [
    { href: '/portal', label: 'Dashboard', icon: '\uD83D\uDCCA' },
  ];

  return (
    <Sidebar
      items={items}
      brandHref="/portal"
      brandLabel="Sabuji"
      brandSub="Client Portal"
      bottomSlot={
        <>
          <PortalTourTrigger />
          <form action={signOutAction}>
            <button
              type="submit"
              className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-all"
            >
              <span className="text-base w-5 text-center">&#x1F6AA;</span>
              <span>Sign out</span>
            </button>
          </form>
        </>
      }
    />
  );
}
