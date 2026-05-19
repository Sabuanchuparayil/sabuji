'use client';

import { Breadcrumb, type BreadcrumbItem } from './Breadcrumb';

interface PageHeaderProps {
  breadcrumbs: BreadcrumbItem[];
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  icon?: React.ReactNode;
  sticky?: boolean;
  children?: React.ReactNode;
}

export function PageHeader({ breadcrumbs, title, subtitle, actions, icon, sticky, children }: PageHeaderProps) {
  return (
    <div className={sticky ? 'sticky top-0 z-10 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200 dark:border-slate-700' : ''}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
        {breadcrumbs.length > 0 && (
          <div className="mb-2">
            <Breadcrumb items={breadcrumbs} />
          </div>
        )}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {icon && (
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-md shadow-indigo-500/25 shrink-0">
                {icon}
              </span>
            )}
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-slate-900 truncate">{title}</h1>
              {subtitle && <p className="text-sm text-slate-500 truncate mt-0.5">{subtitle}</p>}
            </div>
          </div>
          {actions && <div className="flex items-center gap-3 shrink-0">{actions}</div>}
        </div>
        {children}
      </div>
    </div>
  );
}
