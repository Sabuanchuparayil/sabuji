'use client';

import Link from 'next/link';
import { brandWorkspacePath } from '@/lib/client-workspace-routes';
import type { Section, SubTab } from '@/types/client-detail';

export interface SubNavItem {
  id: SubTab;
  label: string;
  locked?: boolean;
  onLockedClick?: () => void;
}

interface WorkspaceSubNavProps {
  clientId: string;
  section: Section;
  activeSubTab: SubTab;
  items: SubNavItem[];
}

export function WorkspaceSubNav({ clientId, section, activeSubTab, items }: WorkspaceSubNavProps) {
  return (
    <div className="flex flex-wrap gap-2 mb-4" role="tablist">
      {items.map((item) => {
        const href = brandWorkspacePath(clientId, section, item.id);
        const active =
          activeSubTab === item.id ||
          (activeSubTab === 'overview' &&
            (item.id === 'plan' || item.id === 'content' || item.id === 'connections' || item.id === 'competitor-landscape'));
        if (item.locked) {
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onLockedClick}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 opacity-80 border border-dashed border-slate-300 dark:border-slate-600"
            >
              {item.label}
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </button>
          );
        }
        return (
          <Link
            key={item.id}
            href={href}
            role="tab"
            aria-selected={active}
            className={`px-4 py-2 text-sm font-medium rounded-xl transition-colors ${
              active
                ? 'bg-indigo-100 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}
