"use client";

import { useEffect, useState, useCallback } from "react";

interface ServiceHealth {
  name: string;
  status: "healthy" | "degraded" | "down" | "unconfigured" | "error";
  statusCode: number | null;
  responseMs: number;
  checkedAt: string;
}

interface HealthData {
  services: ServiceHealth[];
  overall: string;
}

const STATUS_COLORS: Record<string, string> = {
  healthy: "bg-emerald-500",
  degraded: "bg-amber-500",
  down: "bg-red-500",
  unconfigured: "bg-slate-400",
  error: "bg-red-500",
};

const STATUS_LABELS: Record<string, string> = {
  healthy: "Healthy",
  degraded: "Degraded",
  down: "Down",
  unconfigured: "Not configured",
  error: "Error",
};

export default function AdminHealthPage() {
  const [data, setData] = useState<HealthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/health", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setData(json);
        setLastRefresh(new Date());
      }
    } catch {
      /* network error */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 30_000);
    return () => clearInterval(interval);
  }, [refresh]);

  const overallColor =
    data?.overall === "healthy"
      ? "text-emerald-600"
      : "text-amber-600";

  return (
    <div className="p-6 md:p-10 max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Service Health
          </h1>
          {lastRefresh && (
            <p className="text-sm text-slate-500 mt-1">
              Last checked:{" "}
              {lastRefresh.toLocaleTimeString()}
            </p>
          )}
        </div>
        <div className="flex items-center gap-3">
          {data && (
            <span
              className={`text-sm font-semibold ${overallColor}`}
            >
              Overall: {data.overall}
            </span>
          )}
          <button
            onClick={refresh}
            disabled={loading}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            {loading ? "Checking…" : "Refresh"}
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {data?.services.map((svc) => (
          <div
            key={svc.name}
            className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-5 py-4 shadow-sm"
          >
            <div className="flex items-center gap-3">
              <span
                className={`inline-block w-2.5 h-2.5 rounded-full ${STATUS_COLORS[svc.status]}`}
              />
              <span className="font-medium text-slate-800 dark:text-slate-100">
                {svc.name}
              </span>
            </div>
            <div className="flex items-center gap-4 text-sm text-slate-500">
              <span>{STATUS_LABELS[svc.status]}</span>
              {svc.statusCode != null && (
                <span className="font-mono">{svc.statusCode}</span>
              )}
              <span className="font-mono tabular-nums">
                {svc.responseMs}ms
              </span>
            </div>
          </div>
        ))}

        {!data && !loading && (
          <p className="text-sm text-slate-500 text-center py-8">
            Failed to load health data.
          </p>
        )}
      </div>
    </div>
  );
}
