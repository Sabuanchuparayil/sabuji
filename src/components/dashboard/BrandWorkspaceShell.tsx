'use client';

import Link from 'next/link';
import { PageHeader } from '@/components/navigation/PageHeader';
import { PresenceIndicator } from '@/components/dashboard/PresenceIndicator';
import { ScoreRing } from '@/components/dashboard/ScoreRing';
import { OverflowMenu } from '@/components/ui/OverflowMenu';
import { SECTIONS } from '@/lib/client-detail-helpers';
import { brandWorkspacePath } from '@/lib/client-workspace-routes';
import type { Client, Section } from '@/types/client-detail';

interface BrandWorkspaceShellProps {
  clientId: string;
  client: Client;
  activeSection: Section;
  score: number;
  canEdit: boolean;
  onQuickEdit: () => void;
  onArchive: () => void;
  onDelete: () => void;
  children: React.ReactNode;
  banners?: React.ReactNode;
}

export function BrandWorkspaceShell({
  clientId,
  client,
  activeSection,
  score,
  canEdit,
  onQuickEdit,
  onArchive,
  onDelete,
  children,
  banners,
}: BrandWorkspaceShellProps) {
  const sectionBadge = (sectionId: Section) => {
    if (sectionId === 'pulse') {
      if (score > 0) {
        return {
          text: String(score),
          color:
            score >= 70
              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
              : score >= 50
                ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                : 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300',
        };
      }
      return { text: '!', color: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400' };
    }
    if (sectionId === 'strategy') {
      return client.marketingStrategy
        ? { text: '✓', color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' }
        : { text: '!', color: 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300' };
    }
    if (sectionId === 'channels') {
      const n = client.connectedPlatforms?.length ?? 0;
      return n > 0
        ? { text: String(n), color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' }
        : { text: '0', color: 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300' };
    }
    if (sectionId === 'studio') {
      const n = client._count?.contentCalendar ?? 0;
      return n > 0 ? { text: String(n), color: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300' } : null;
    }
    if (sectionId === 'competitors') {
      const n = Math.max(client.competitorWebsites?.length ?? 0, client.pulseReport?.competitorAnalysis?.length ?? 0);
      return n > 0 ? { text: String(n), color: 'bg-violet-100 text-violet-800 dark:bg-violet-950/50 dark:text-violet-300' } : null;
    }
    return null;
  };

  return (
    <div className="min-h-full bg-dashboard-gradient">
      <PageHeader
        sticky
        breadcrumbs={[
          { label: 'Home', href: '/dashboard' },
          { label: 'Brands', href: '/dashboard/clients' },
          { label: client.businessName },
        ]}
        title={client.businessName}
        subtitle={client.industry}
        actions={
          <>
            <PresenceIndicator clientId={clientId} />
            {score > 0 && <ScoreRing score={score} size={44} />}
            {canEdit && (
              <>
                <Link
                  href={`/dashboard/${client.id}/edit`}
                  title="Edit full profile"
                  className="px-3 py-1.5 text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg transition-colors border border-indigo-200 dark:border-indigo-800"
                >
                  Edit Profile
                </Link>
                <button
                  type="button"
                  onClick={onQuickEdit}
                  title="Quick edit"
                  className="p-2 text-slate-400 dark:text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-xl transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                </button>
                {client.lifecycleStatus !== 'archived' && (
                  <button
                    type="button"
                    onClick={onArchive}
                    title="Archive brand"
                    className="px-3 py-1.5 text-sm font-medium text-amber-800 dark:text-amber-200 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-lg transition-colors border border-amber-200 dark:border-amber-800"
                  >
                    Archive
                  </button>
                )}
                <button
                  type="button"
                  onClick={onDelete}
                  title="Delete brand"
                  className="p-2 text-slate-400 dark:text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </>
            )}
          </>
        }
      >
        <nav
          className="flex items-start gap-1"
          aria-label="Brand workspace sections"
          data-tour="brand-section-nav"
        >
          {(() => {
            const primaryIds: Section[] = ['pulse', 'strategy', 'studio', 'channels'];
            const moreIds: Section[] = ['competitors', 'team', 'reports'];
            const primary = SECTIONS.filter((s) => primaryIds.includes(s.id));
            const more = SECTIONS.filter((s) => moreIds.includes(s.id));
            const activeMore = more.find((s) => s.id === activeSection) ?? null;
            const linkClass = (isActive: boolean) =>
              `flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg whitespace-nowrap transition-colors shrink-0 ${
                isActive
                  ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200 ring-1 ring-indigo-200 dark:ring-indigo-800'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
              }`;
            const renderSection = (s: (typeof SECTIONS)[number]) => {
              const badge = sectionBadge(s.id);
              return (
                <Link
                  key={s.id}
                  href={brandWorkspacePath(clientId, s.id)}
                  data-tour={`workspace-${s.id}`}
                  className={linkClass(activeSection === s.id)}
                >
                  <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d={s.icon} />
                  </svg>
                  {s.label}
                  {badge && (
                    <span
                      className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-bold rounded-full leading-none ${badge.color}`}
                    >
                      {badge.text}
                    </span>
                  )}
                </Link>
              );
            };
            return (
              <>
                <div className="flex min-w-0 gap-1 overflow-x-auto pb-1 -mx-1 px-1">
                  {primary.map(renderSection)}
                  {activeMore ? renderSection(activeMore) : null}
                </div>
                <OverflowMenu
                  className="shrink-0"
                  summary="More"
                  summaryClassName={linkClass(Boolean(activeMore))}
                  panelClassName="absolute right-0 z-20 mt-1 min-w-[11rem] rounded-xl border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900"
                >
                    {more.map((s) => (
                      <Link
                        key={s.id}
                        href={brandWorkspacePath(clientId, s.id)}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        {s.label}
                      </Link>
                    ))}
                </OverflowMenu>
              </>
            );
          })()}
        </nav>
      </PageHeader>

      <div className="max-w-7xl mx-auto p-4 sm:p-6 pb-10">
        {banners}
        {children}
      </div>
    </div>
  );
}
