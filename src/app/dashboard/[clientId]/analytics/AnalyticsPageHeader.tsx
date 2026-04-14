import { Breadcrumb } from '@/components/navigation/Breadcrumb';
import { PERIOD_OPTIONS } from './types';

type Props = {
  clientId: string;
  businessName: string;
  periodDays: number;
  onPeriodChange: (days: number) => void;
};

export function AnalyticsPageHeader({ clientId, businessName, periodDays, onPeriodChange }: Props) {
  return (
    <div className="space-y-3">
      <Breadcrumb items={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Brands', href: '/dashboard/clients' }, { label: businessName, href: `/dashboard/${clientId}` }, { label: 'Analytics' }]} />
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Analytics & ROI</h1>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wide">Period</span>
          {PERIOD_OPTIONS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => onPeriodChange(d)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                periodDays === d
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:border-indigo-300 dark:hover:border-indigo-500'
              }`}
            >
              {d === 0 ? 'All' : `${d}d`}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
