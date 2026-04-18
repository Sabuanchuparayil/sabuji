import type { Dispatch, SetStateAction } from 'react';
import type { ReportSchedule } from './types';

export type ScheduleFormState = {
  frequency: 'weekly' | 'monthly';
  recipients: string;
  dayOfWeek: number;
};

type Props = {
  reportSchedule: ReportSchedule;
  scheduleLoading: boolean;
  scheduleForm: ScheduleFormState;
  setScheduleForm: Dispatch<SetStateAction<ScheduleFormState>>;
  onSave: () => void;
  onClear: () => void;
};

export function ReportScheduleSection({
  reportSchedule,
  scheduleLoading,
  scheduleForm,
  setScheduleForm,
  onSave,
  onClear,
}: Props) {
  return (
    <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6">
      <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-1">Email report schedule</h2>
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
        Recipients receive a monthly report on the <strong>1st</strong> (UTC) or a <strong>weekly</strong> report on the chosen weekday.
        Your host should call{' '}
        <code className="text-xs bg-slate-100 dark:bg-slate-800 dark:text-slate-200 px-1 rounded">POST …/internal/cron/scheduled-reports</code> daily (e.g. Railway Cron) with{' '}
        <code className="text-xs bg-slate-100 dark:bg-slate-800 dark:text-slate-200 px-1 rounded">x-internal-token: INTERNAL_SERVICE_TOKEN</code>. Requires Plunk (
        <code className="text-xs dark:text-slate-300">PLUNK_API_KEY</code> — secret sk_… key).
      </p>
      {reportSchedule && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-100 text-sm text-emerald-900">
          <p className="font-medium">Active: {reportSchedule.frequency}</p>
          <p className="mt-1">To: {reportSchedule.recipients.join(', ')}</p>
          {reportSchedule.lastSentAt && (
            <p className="mt-1 text-emerald-800/80">Last sent: {new Date(reportSchedule.lastSentAt).toLocaleString()}</p>
          )}
          <button
            type="button"
            onClick={onClear}
            disabled={scheduleLoading}
            className="mt-2 text-sm font-medium text-rose-700 hover:underline"
          >
            Remove schedule
          </button>
        </div>
      )}
      <div className="grid gap-3 max-w-lg">
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Frequency</label>
        <select
          value={scheduleForm.frequency}
          onChange={(e) => setScheduleForm((f) => ({ ...f, frequency: e.target.value as 'weekly' | 'monthly' }))}
          className="rounded-xl border border-slate-200 dark:border-slate-600 px-3 py-2 text-sm bg-white dark:bg-slate-800 dark:text-slate-100"
        >
          <option value="weekly">Weekly</option>
          <option value="monthly">Monthly</option>
        </select>
        {scheduleForm.frequency === 'weekly' && (
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Day of week (0=Sun)</label>
            <input
              type="number"
              min={0}
              max={6}
              value={scheduleForm.dayOfWeek}
              onChange={(e) => setScheduleForm((f) => ({ ...f, dayOfWeek: Number(e.target.value) }))}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-600 px-3 py-2 text-sm bg-white dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
        )}
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Recipients (comma-separated)</label>
          <textarea
            value={scheduleForm.recipients}
            onChange={(e) => setScheduleForm((f) => ({ ...f, recipients: e.target.value }))}
            placeholder="you@agency.com, client@brand.com"
            rows={2}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-600 px-3 py-2 text-sm bg-white dark:bg-slate-800 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500"
          />
        </div>
        <button
          type="button"
          onClick={onSave}
          disabled={scheduleLoading}
          className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 disabled:opacity-50"
        >
          {scheduleLoading ? 'Saving…' : 'Save schedule'}
        </button>
      </div>
    </section>
  );
}
