"use client";

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

export function CampaignInsightsChart({
  metrics,
}: {
  metrics: {
    impressions: number;
    reach: number;
    spend: number;
    clicks: number;
    conversions: number;
  };
}) {
  const data = [
    { name: "Impressions", value: metrics.impressions },
    { name: "Reach", value: metrics.reach },
    { name: "Spend", value: Math.round(metrics.spend * 100) / 100 },
    { name: "Clicks", value: metrics.clicks },
    { name: "Conv.", value: metrics.conversions },
  ];

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200" />
          <XAxis dataKey="name" tick={{ fontSize: 11 }} className="text-slate-600" />
          <YAxis tick={{ fontSize: 11 }} width={48} />
          <Tooltip />
          <Bar dataKey="value" fill="#6366f1" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
