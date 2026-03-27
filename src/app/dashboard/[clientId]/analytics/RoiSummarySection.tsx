import type { RoiSummary } from './types';
import { formatDelta } from './utils';

type Props = {
  roiSummary: RoiSummary | null;
  roiSummaryError: string | null;
  roiSummaryLoading: boolean;
};

export function RoiSummarySection({ roiSummary, roiSummaryError, roiSummaryLoading }: Props) {
  return (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
      <div className="flex items-center justify-between gap-4 mb-4 flex-wrap">
        <h2 className="text-lg font-semibold text-slate-900">ROI summary</h2>
        {roiSummaryLoading && <span className="text-sm text-slate-400">Updating…</span>}
      </div>
      {roiSummaryError && (
        <p className="text-sm text-amber-800 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2 mb-4">{roiSummaryError}</p>
      )}
      {roiSummary && !roiSummaryError && (
        <>
          <p className="text-xs text-slate-500 mb-4">
            Period: {new Date(roiSummary.period.from).toLocaleDateString()} →{' '}
            {new Date(roiSummary.period.to).toLocaleDateString()} ({roiSummary.period.days} days)
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 mb-6">
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
              <p className="text-xs text-slate-500">ROI</p>
              <p className="text-xl font-bold text-slate-900">{roiSummary.roi.toFixed(1)}%</p>
              <p className="text-xs text-slate-500 mt-0.5">Δ {formatDelta(roiSummary.roiDelta)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
              <p className="text-xs text-slate-500">Spend</p>
              <p className="text-xl font-bold text-slate-900">${roiSummary.totalSpend.toFixed(2)}</p>
              <p className="text-xs text-slate-500 mt-0.5">Δ {formatDelta(roiSummary.spendDelta)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
              <p className="text-xs text-slate-500">Revenue</p>
              <p className="text-xl font-bold text-slate-900">${roiSummary.totalRevenue.toFixed(2)}</p>
              <p className="text-xs text-slate-500 mt-0.5">Δ {formatDelta(roiSummary.revenueDelta)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
              <p className="text-xs text-slate-500">CTR</p>
              <p className="text-xl font-bold text-slate-900">{roiSummary.ctr.toFixed(2)}%</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
              <p className="text-xs text-slate-500">CPC</p>
              <p className="text-xl font-bold text-slate-900">${roiSummary.cpc.toFixed(2)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
              <p className="text-xs text-slate-500">Eng. rate</p>
              <p className="text-xl font-bold text-slate-900">{roiSummary.engagementRate.toFixed(2)}%</p>
            </div>
          </div>
          {roiSummary.channelBreakdown.length > 0 && (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-2 pr-4 font-medium">Platform</th>
                    <th className="py-2 pr-4 font-medium text-right">Spend</th>
                    <th className="py-2 pr-4 font-medium text-right">Revenue</th>
                    <th className="py-2 pr-4 font-medium text-right">Conv.</th>
                    <th className="py-2 font-medium text-right">ROI</th>
                  </tr>
                </thead>
                <tbody>
                  {roiSummary.channelBreakdown.map((ch) => (
                    <tr key={ch.platform} className="border-b border-slate-100">
                      <td className="py-2 pr-4 font-medium text-slate-800 capitalize">{ch.platform}</td>
                      <td className="py-2 pr-4 text-right">${ch.spend.toFixed(2)}</td>
                      <td className="py-2 pr-4 text-right">${ch.revenue.toFixed(2)}</td>
                      <td className="py-2 pr-4 text-right">{ch.conversions}</td>
                      <td className="py-2 text-right">{ch.roi.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
