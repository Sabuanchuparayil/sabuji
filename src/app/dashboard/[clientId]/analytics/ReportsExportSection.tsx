type Props = {
  htmlReportLoading: boolean;
  roiSummaryError: string | null;
  onOpenHtml: () => void;
  onDownloadJson: () => void;
  brandedReportHref?: string;
};

export function ReportsExportSection({
  htmlReportLoading,
  roiSummaryError,
  onOpenHtml,
  onDownloadJson,
  brandedReportHref,
}: Props) {
  return (
    <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6">
      <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-1">Reports</h2>
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
        HTML report uses the same date range as the period selector above. JSON includes metrics, content stats, and milestones.
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onOpenHtml}
          disabled={htmlReportLoading}
          className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50"
        >
          {htmlReportLoading ? 'Opening…' : 'Open HTML report'}
        </button>
        <button
          type="button"
          onClick={onDownloadJson}
          className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-700"
        >
          Download JSON
        </button>
        {brandedReportHref && (
          <a
            href={brandedReportHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex px-4 py-2 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-100 text-sm font-medium hover:bg-indigo-100 dark:hover:bg-indigo-900/60"
          >
            Branded HTML report
          </a>
        )}
      </div>
      {roiSummaryError && <p className="text-xs text-slate-400 dark:text-slate-500 mt-3">Report exports require agency access.</p>}
    </section>
  );
}
