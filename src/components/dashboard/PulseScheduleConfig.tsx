"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { notify } from "@/lib/notify";

const SCHEDULES = [
  { value: "off", label: "Off" },
  { value: "weekly", label: "Weekly" },
  { value: "biweekly", label: "Every 2 weeks" },
  { value: "monthly", label: "Monthly" },
];

export function PulseScheduleConfig({ clientId }: { clientId: string }) {
  const apiFetch = useDashboardFetch();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);

  const { data } = useQuery({
    queryKey: ["pulse-schedule", clientId],
    queryFn: async () => {
      const res = await apiFetch(`/api/clients/${clientId}/pulse/schedule`);
      if (!res.ok) throw new Error("Failed to load schedule");
      return res.json() as Promise<{ schedule: string; lastRun: string | null }>;
    },
    enabled: open,
  });

  const mutation = useMutation({
    mutationFn: async (schedule: string) => {
      const res = await apiFetch(`/api/clients/${clientId}/pulse/schedule`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schedule }),
      });
      if (!res.ok) throw new Error("Failed to update schedule");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pulse-schedule", clientId] });
      notify.success("Pulse schedule updated");
    },
    onError: () => {
      notify.error("Could not update schedule");
    },
  });

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="text-sm text-indigo-600 hover:text-indigo-700 font-medium"
      >
        {open ? "Hide schedule" : "Auto-Pulse schedule"}
      </button>

      {open && data && (
        <div className="mt-3 flex items-center gap-3">
          <select
            value={data.schedule}
            onChange={(e) => mutation.mutate(e.target.value)}
            disabled={mutation.isPending}
            className="text-sm border border-slate-200 dark:border-slate-600 rounded-lg px-3 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
          >
            {SCHEDULES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          {data.lastRun && (
            <span className="text-xs text-slate-400">
              Last run: {new Date(data.lastRun).toLocaleDateString()}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
