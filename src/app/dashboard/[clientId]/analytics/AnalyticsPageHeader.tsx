import { PERIOD_OPTIONS } from './types';

type Props = {
  periodDays: number;
  onPeriodChange: (days: number) => void;
};

export function AnalyticsPageHeader({ periodDays, onPeriodChange }: Props) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Analytics & ROI</h2>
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
  );
}
