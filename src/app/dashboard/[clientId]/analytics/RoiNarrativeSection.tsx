import type { RoiNarrative } from './types';

type Props = {
  narrative: RoiNarrative | null;
  narrativeGeneratedAt: string | null;
  narrativeLoading: boolean;
  roiSummaryError: string | null;
  onGenerate: () => void;
};

export function RoiNarrativeSection({
  narrative,
  narrativeGeneratedAt,
  narrativeLoading,
  roiSummaryError,
  onGenerate,
}: Props) {
  return (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">AI ROI narrative</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Executive summary, wins, and recommendations from your metrics for the selected period.
          </p>
        </div>
        <button
          type="button"
          onClick={onGenerate}
          disabled={narrativeLoading || !!roiSummaryError}
          className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {narrativeLoading ? 'Generating…' : 'Generate narrative'}
        </button>
      </div>
      {narrativeGeneratedAt && (
        <p className="text-xs text-slate-400 mb-3">Generated {new Date(narrativeGeneratedAt).toLocaleString()}</p>
      )}
      {narrative && (
        <div className="space-y-4 text-sm text-slate-700">
          {narrative.executiveSummary && (
            <div>
              <h3 className="font-semibold text-slate-900 mb-1">Executive summary</h3>
              <p className="whitespace-pre-wrap leading-relaxed">{narrative.executiveSummary}</p>
            </div>
          )}
          {narrative.keyWins && narrative.keyWins.length > 0 && (
            <div>
              <h3 className="font-semibold text-slate-900 mb-1">Key wins</h3>
              <ul className="list-disc list-inside space-y-1">
                {narrative.keyWins.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}
          {narrative.areasForImprovement && narrative.areasForImprovement.length > 0 && (
            <div>
              <h3 className="font-semibold text-slate-900 mb-1">Areas for improvement</h3>
              <ul className="list-disc list-inside space-y-1">
                {narrative.areasForImprovement.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}
          {narrative.recommendations && narrative.recommendations.length > 0 && (
            <div>
              <h3 className="font-semibold text-slate-900 mb-2">Recommendations</h3>
              <ul className="space-y-2">
                {narrative.recommendations.map((r, i) => (
                  <li key={i} className="rounded-lg border border-slate-100 bg-slate-50/80 p-3">
                    <p className="font-medium text-slate-900">{r.action}</p>
                    <p className="text-slate-600 mt-0.5">{r.expectedImpact}</p>
                    <span className="inline-block mt-1 text-xs font-medium text-indigo-600 uppercase">{r.priority}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {(narrative.spendEfficiency || narrative.nextPeriodForecast) && (
            <div className="grid md:grid-cols-2 gap-4 pt-2">
              {narrative.spendEfficiency && (
                <div className="rounded-xl border border-slate-100 p-3">
                  <h3 className="font-semibold text-slate-900 text-sm mb-1">Spend efficiency</h3>
                  <p className="text-slate-600">{narrative.spendEfficiency}</p>
                </div>
              )}
              {narrative.nextPeriodForecast && (
                <div className="rounded-xl border border-slate-100 p-3">
                  <h3 className="font-semibold text-slate-900 text-sm mb-1">Next period</h3>
                  <p className="text-slate-600">{narrative.nextPeriodForecast}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
