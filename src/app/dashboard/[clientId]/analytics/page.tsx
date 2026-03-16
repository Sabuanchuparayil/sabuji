'use client';

import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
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

interface MetricRow {
  date: string;
  platform: string;
  impressions: number;
  clicks: number;
  engagements: number;
  conversions: number;
  spend: number;
  revenue?: number;
}

interface Prediction {
  id: string;
  predictionType: string;
  timeframe: string;
  predictedValue: number;
  confidence: number;
  actualValue: number | null;
  actualDate: string | null;
}

interface Client {
  id: string;
  businessName: string;
  performanceMetrics?: MetricRow[];
  marketingStrategy?: {
    predictions?: Prediction[];
  } | null;
}

export default function AnalyticsPage() {
  const params = useParams();
  const router = useRouter();
  const apiFetch = useDashboardFetch();
  const clientId = params.clientId as string;
  const [client, setClient] = useState<Client | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!clientId) return;
    apiFetch(`/api/clients/${clientId}`)
      .then((res) => {
        if (res.status === 401) {
          router.push('/auth/login');
          return null;
        }
        if (!res.ok) {
          toast.error(`Failed to load analytics data (${res.status})`);
          return null;
        }
        return res.json();
      })
      .then((data) => setClient(data))
      .catch((err) => {
        toast.error('Network error loading analytics');
        console.error('[Analytics] client fetch error:', err);
      })
      .finally(() => setLoading(false));
  }, [clientId, router, apiFetch]);

  useEffect(() => {
    if (!clientId) return;
    apiFetch(`/api/clients/${clientId}/metrics`)
      .then((res) => res.ok ? res.json() : null)
      .then((metrics) => {
        if (metrics && client) setClient((prev) => (prev ? { ...prev, performanceMetrics: metrics } : null));
      })
      .catch((err) => {
        console.error('[Analytics] metrics fetch error:', err);
      });
  }, [clientId, apiFetch]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  if (!client) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <p className="text-gray-600">Client not found.</p>
      </div>
    );
  }

  const metrics = client.performanceMetrics || [];
  const totalReach = metrics.reduce((s, m) => s + m.impressions, 0);
  const totalEngagement = metrics.reduce((s, m) => s + m.engagements, 0);
  const totalConversions = metrics.reduce((s, m) => s + m.conversions, 0);
  const totalSpend = metrics.reduce((s, m) => s + m.spend, 0);
  const totalRevenue = metrics.reduce((s, m) => s + (m.revenue || 0), 0);
  const roi = totalSpend > 0 ? ((totalRevenue - totalSpend) / totalSpend) * 100 : 0;

  const byDate = metrics.reduce<Record<string, { date: string; impressions: number; engagements: number; conversions: number; spend: number }>>(
    (acc, m) => {
      const d = m.date.slice(0, 10);
      if (!acc[d]) acc[d] = { date: d, impressions: 0, engagements: 0, conversions: 0, spend: 0 };
      acc[d].impressions += m.impressions;
      acc[d].engagements += m.engagements;
      acc[d].conversions += m.conversions;
      acc[d].spend += m.spend;
      return acc;
    },
    {}
  );
  const chartData = Object.values(byDate).sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6 flex items-center gap-4">
          <Link
            href={`/dashboard/${clientId}`}
            className="text-gray-500 hover:text-gray-700"
          >
            ← {client.businessName}
          </Link>
          <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
          <div className="bg-white rounded-lg shadow p-4">
            <p className="text-sm text-gray-500">Reach</p>
            <p className="text-2xl font-bold text-gray-900">{totalReach.toLocaleString()}</p>
          </div>
          <div className="bg-white rounded-lg shadow p-4">
            <p className="text-sm text-gray-500">Engagement</p>
            <p className="text-2xl font-bold text-gray-900">{totalEngagement.toLocaleString()}</p>
          </div>
          <div className="bg-white rounded-lg shadow p-4">
            <p className="text-sm text-gray-500">Conversions</p>
            <p className="text-2xl font-bold text-gray-900">{totalConversions}</p>
          </div>
          <div className="bg-white rounded-lg shadow p-4">
            <p className="text-sm text-gray-500">Spend</p>
            <p className="text-2xl font-bold text-gray-900">${totalSpend.toFixed(2)}</p>
          </div>
          <div className="bg-white rounded-lg shadow p-4">
            <p className="text-sm text-gray-500">ROI</p>
            <p className="text-2xl font-bold text-gray-900">{roi.toFixed(1)}%</p>
          </div>
        </div>

        {chartData.length > 0 ? (
          <div className="bg-white rounded-lg shadow p-6 mb-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Performance over time</h2>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="impressions" stroke="#3b82f6" name="Impressions" />
                  <Line type="monotone" dataKey="engagements" stroke="#10b981" name="Engagements" />
                  <Line type="monotone" dataKey="conversions" stroke="#f59e0b" name="Conversions" />
                  <Line type="monotone" dataKey="spend" stroke="#ef4444" name="Spend" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow p-6 mb-6">
            <p className="text-gray-500">No performance data yet. Connect platforms and run campaigns to see metrics.</p>
          </div>
        )}

        {client.marketingStrategy?.predictions && client.marketingStrategy.predictions.length > 0 && (
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Predicted vs actual</h2>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-2 font-medium text-gray-700">Metric</th>
                    <th className="text-left py-2 font-medium text-gray-700">Timeframe</th>
                    <th className="text-right py-2 font-medium text-gray-700">Predicted</th>
                    <th className="text-right py-2 font-medium text-gray-700">Actual</th>
                    <th className="text-right py-2 font-medium text-gray-700">Confidence</th>
                  </tr>
                </thead>
                <tbody>
                  {client.marketingStrategy.predictions.map((p) => (
                    <tr key={p.id} className="border-b border-gray-100">
                      <td className="py-2 capitalize">{p.predictionType}</td>
                      <td className="py-2">{p.timeframe}</td>
                      <td className="py-2 text-right">{p.predictedValue.toLocaleString()}</td>
                      <td className="py-2 text-right">{p.actualValue != null ? p.actualValue.toLocaleString() : '—'}</td>
                      <td className="py-2 text-right">{p.confidence}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
