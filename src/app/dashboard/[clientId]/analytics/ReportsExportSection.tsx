type Props = {
  htmlReportLoading: boolean;
  roiSummaryError: string | null;
  onOpenHtml: () => void;
  onDownloadJson: () => void;
};

export function ReportsExportSection({ htmlReportLoading, roiSummaryError, onOpenHtml, onDownloadJson }: Props) {
  return (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
      <h2 className="text-lg font-semibold text-slate-900 mb-1">Reports</h2>
      <p className="text-sm text-slate-500 mb-4">
        HTML report uses the same date range as the period selector above. JSON includes metrics, content stats, and milestones.
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onOpenHtml}
          disabled={htmlReportLoading}
          className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
        >
          {htmlReportLoading ? 'Opening…' : 'Open HTML report'}
        </button>
        <button
          type="button"
          onClick={onDownloadJson}
          className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50"
        >
          Download JSON
        </button>
      </div>
      {roiSummaryError && <p className="text-xs text-slate-400 mt-3">Report exports require agency access.</p>}
    </section>
  );
}
