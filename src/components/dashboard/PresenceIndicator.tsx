"use client";

import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";

interface Viewer {
  userId: string;
  name: string;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

const COLORS = [
  "bg-blue-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-violet-500",
  "bg-rose-500",
];

export function PresenceIndicator({ clientId }: { clientId: string }) {
  const apiFetch = useDashboardFetch();
  const qc = useQueryClient();

  const { data: viewers = [] } = useQuery({
    queryKey: ["presence", clientId],
    queryFn: async () => {
      const res = await apiFetch(
        `/api/clients/${clientId}/presence/heartbeat`,
        { method: "POST" },
      );
      if (!res.ok) return [];
      const json = await res.json();
      const viewers = (json as { viewers?: unknown }).viewers;
      return Array.isArray(viewers) ? viewers as Viewer[] : [];
    },
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  useEffect(() => {
    return () => {
      qc.removeQueries({ queryKey: ["presence", clientId] });
    };
  }, [clientId, qc]);

  if (viewers.length === 0) return null;

  return (
    <div className="flex items-center -space-x-2" title={viewers.map((v) => v.name).join(", ")}>
      {viewers.slice(0, 5).map((v, i) => (
        <div
          key={v.userId}
          className={`w-7 h-7 rounded-full ${COLORS[i % COLORS.length]} text-white text-xs font-medium flex items-center justify-center ring-2 ring-white dark:ring-slate-900`}
          title={v.name}
        >
          {initials(v.name)}
        </div>
      ))}
      {viewers.length > 5 && (
        <div className="w-7 h-7 rounded-full bg-slate-300 text-slate-700 text-xs font-medium flex items-center justify-center ring-2 ring-white dark:ring-slate-900">
          +{viewers.length - 5}
        </div>
      )}
    </div>
  );
}
