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
};

export function StoredMetricsSection({ metrics }: Props) {
  const totalReach = metrics.reduce((s, m) => s + m.impressions, 0);
  const totalEngagement = metrics.reduce((s, m) => s + m.engagements, 0);
  const totalConversions = metrics.reduce((s, m) => s + m.conversions, 0);
  const totalSpend = metrics.reduce((s, m) => s + m.spend, 0);
  const totalRevenue = metrics.reduce((s, m) => s + (m.revenue || 0), 0);
  const roiRaw = totalSpend > 0 ? ((totalRevenue - totalSpend) / totalSpend) * 100 : 0;
  const chartData = buildChartData(metrics);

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
          <p className="text-slate-500">
            No performance rows yet. Connect platforms and run campaigns — or import metrics — to populate charts.
          </p>
        </div>
      )}
    </section>
  );
}
