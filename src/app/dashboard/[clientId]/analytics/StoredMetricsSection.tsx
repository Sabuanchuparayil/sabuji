import Link from 'next/link';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import type { MetricRow } from './types';

type ChartPoint = {
  date: string;
  impressions: number;
  engagements: number;
  conversions: number;
  spend: number;
};

function buildChartData(metrics: MetricRow[]): ChartPoint[] {
  const byDate = metrics.reduce<Record<string, ChartPoint>>((acc, m) => {
    const d = m.date.slice(0, 10);
    if (!acc[d]) acc[d] = { date: d, impressions: 0, engagements: 0, conversions: 0, spend: 0 };
    acc[d].impressions += m.impressions;
    acc[d].engagements += m.engagements;
    acc[d].conversions += m.conversions;
    acc[d].spend += m.spend;
    return acc;
  }, {});
  return Object.values(byDate).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}

type Props = {
  metrics: MetricRow[];
  clientId: string;
};

export function StoredMetricsSection({ metrics, clientId }: Props) {
  const totalReach = metrics.reduce((s, m) => s + m.impressions, 0);
  const totalEngagement = metrics.reduce((s, m) => s + m.engagements, 0);
  const totalConversions = metrics.reduce((s, m) => s + m.conversions, 0);
  const totalSpend = metrics.reduce((s, m) => s + m.spend, 0);
  const totalRevenue = metrics.reduce((s, m) => s + (m.revenue || 0), 0);
  const roiRaw = totalSpend > 0 ? ((totalRevenue - totalSpend) / totalSpend) * 100 : 0;
  const chartData = buildChartData(metrics);

  if (metrics.length === 0) {
    return (
      <section>
        <h2 className="text-lg font-semibold text-slate-900 mb-4">Stored metrics</h2>
        <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white shadow-sm p-8 max-w-xl">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 mb-4">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-slate-900">No analytics data yet</h3>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Performance rows will show reach, engagement, spend, and ROI once data flows in. Follow these steps:
          </p>
          <ol className="mt-4 text-sm text-slate-700 space-y-2 list-decimal pl-5">
            <li>
              <strong>Connect social accounts</strong> in the Channels tab so we can sync platform metrics.
            </li>
            <li>
              <strong>Create and publish content</strong> from the Studio tab (scheduled or immediate posts).
            </li>
            <li>
              Data appears here automatically as campaigns run and metrics are recorded — no extra import required for standard flows.
            </li>
          </ol>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={`/dashboard/${clientId}?tab=channels`}
              className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Open Channels
            </Link>
            <Link
              href={`/dashboard/${clientId}?tab=studio`}
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              Open Studio
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section>
      <h2 className="text-lg font-semibold text-slate-900 mb-4">Stored metrics</h2>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wide">Reach</p>
          <p className="text-2xl font-bold text-slate-900">{totalReach.toLocaleString()}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wide">Engagement</p>
          <p className="text-2xl font-bold text-slate-900">{totalEngagement.toLocaleString()}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wide">Conversions</p>
          <p className="text-2xl font-bold text-slate-900">{totalConversions}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wide">Spend (stored)</p>
          <p className="text-2xl font-bold text-slate-900">${totalSpend.toFixed(2)}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wide">ROI (raw)</p>
          <p className="text-2xl font-bold text-slate-900">{roiRaw.toFixed(1)}%</p>
          <p className="text-xs text-slate-400 mt-1">All loaded rows in DB</p>
        </div>
      </div>

      {chartData.length > 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <h3 className="text-base font-semibold text-slate-900 mb-4">Performance over time</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="impressions" stroke="#4f46e5" name="Impressions" />
                <Line type="monotone" dataKey="engagements" stroke="#10b981" name="Engagements" />
                <Line type="monotone" dataKey="conversions" stroke="#f59e0b" name="Conversions" />
                <Line type="monotone" dataKey="spend" stroke="#ef4444" name="Spend" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <h3 className="text-base font-semibold text-slate-900 mb-2">Performance over time</h3>
          <p className="text-slate-500 text-sm mb-4">
            Rows exist but could not be grouped into a chart. Check that dates are valid on imported metrics.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href={`/dashboard/${clientId}?tab=channels`}
              className="text-sm font-medium text-indigo-600 hover:underline"
            >
              Channels →
            </Link>
            <Link
              href={`/dashboard/${clientId}?tab=studio`}
              className="text-sm font-medium text-indigo-600 hover:underline"
            >
              Studio →
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
