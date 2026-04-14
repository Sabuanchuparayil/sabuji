"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";

interface ActivityItem {
  type: string;
  description: string;
  clientId: string;
  clientName: string;
  timestamp: string | null;
}

const TYPE_ICONS: Record<string, string> = {
  content_created: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
  strategy_generated: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z",
  pulse_run: "M13 10V3L4 14h7v7l9-11h-7z",
  approval_decision: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z",
};

function timeAgo(ts: string | null): string {
  if (!ts) return "";
  const diff = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function ActivityFeed() {
  const apiFetch = useDashboardFetch();
  const [open, setOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["activity-feed"],
    queryFn: async () => {
      const res = await apiFetch("/api/clients-proxy/activity?limit=20");
      if (!res.ok) throw new Error("Failed to load activity");
      const json = await res.json();
      const items = (json as { items?: unknown }).items;
      return Array.isArray(items) ? items as ActivityItem[] : [];
    },
    enabled: open,
    staleTime: 60_000,
  });

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-5 py-4 text-left"
      >
        <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
          Recent Activity
        </h3>
        <svg
          className={`w-4 h-4 text-slate-400 dark:text-slate-500 transition-transform ${open ? "rotate-180" : ""}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="px-5 pb-4 space-y-3">
          {isLoading && (
            <div className="space-y-3" aria-busy="true" aria-label="Loading activity">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex gap-3 animate-pulse">
                  <div className="h-9 w-9 rounded-lg bg-slate-200 dark:bg-slate-600 shrink-0" />
                  <div className="flex-1 space-y-2 py-0.5">
                    <div className="h-3.5 bg-slate-200 dark:bg-slate-600 rounded w-3/4" />
                    <div className="h-3 bg-slate-100 dark:bg-slate-700 rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          )}
          {data && data.length === 0 && (
            <p className="text-sm text-slate-400 dark:text-slate-500">No recent activity</p>
          )}
          {data?.map((item, i) => (
            <div key={i} className="flex items-start gap-3">
              <div className="mt-0.5 flex-shrink-0 w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-900/30 flex items-center justify-center">
                <svg
                  className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d={TYPE_ICONS[item.type] || TYPE_ICONS.content_created}
                  />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-slate-700 dark:text-slate-200 truncate">
                  {item.description}
                </p>
                <p className="text-xs text-slate-400 dark:text-slate-500">
                  {item.clientName}
                  {item.timestamp && ` · ${timeAgo(item.timestamp)}`}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
