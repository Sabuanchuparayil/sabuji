"use client";

import { useCallback, useEffect, useState } from "react";
import { useAdminToken } from "../AdminTokenProvider";
import { messageFromApi } from "@/lib/errors";

type QueueRow =
  | { name: string; mode: "inline" }
  | {
      name: string;
      mode: "redis";
      waiting: number;
      active: number;
      completed: number;
      failed: number;
      delayed: number;
      paused: number;
    };

export default function AdminQueueMonitorPage() {
  const token = useAdminToken();
  const [status, setStatus] = useState<{
    mode?: string;
    redis?: boolean;
    queues?: QueueRow[];
    message?: string;
  } | null>(null);
  const [health, setHealth] = useState<Record<string, unknown> | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [qRes, hRes] = await Promise.all([
        fetch("/api/admin/queue-status", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/admin/worker-health-social", { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (!qRes.ok) setErr(messageFromApi(qRes.status, null));
      else {
        setErr(null);
        setStatus(await qRes.json());
      }
      if (hRes.ok) setHealth(await hRes.json());
    } catch {
      setErr("Failed to load");
    }
  }, [token]);

  useEffect(() => {
    load();
    const t = setInterval(load, 10_000);
    return () => clearInterval(t);
  }, [load]);

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Social service queues</h1>
        <p className="text-sm text-slate-500 mt-1">Refreshes every 10 seconds. Data from social-service via platform admin proxy.</p>
      </div>
      {err && <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-4 py-3">{err}</div>}
      {status?.mode === "inline" && (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 text-sm rounded-xl px-4 py-3">
          {status.message ?? "Jobs are running in-process (no Redis). Queue counts are not available."}
        </div>
      )}
      {health && (
        <div className="bg-white rounded-xl border border-slate-200 p-4 text-sm">
          <p className="font-semibold text-slate-800 mb-2">Worker health</p>
          <ul className="text-slate-600 space-y-1">
            <li>Uptime: {String(health.uptimeSeconds ?? "—")}s</li>
            <li>Redis enabled: {String(health.redisEnabled)}</li>
            <li>Workers running: {String(health.workersRunning)}</li>
            {typeof health.note === "string" && <li className="text-slate-500">{health.note}</li>}
          </ul>
        </div>
      )}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {(status?.queues ?? []).map((q) => (
          <div key={q.name} className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="font-semibold text-slate-900 capitalize">{q.name}</p>
            <p className="text-xs text-slate-500 mb-2">{q.mode}</p>
            {q.mode === "redis" && (
              <dl className="text-xs text-slate-600 grid grid-cols-2 gap-1">
                <dt>Waiting</dt>
                <dd>{q.waiting}</dd>
                <dt>Active</dt>
                <dd>{q.active}</dd>
                <dt>Completed</dt>
                <dd>{q.completed}</dd>
                <dt>Failed</dt>
                <dd>{q.failed}</dd>
                <dt>Delayed</dt>
                <dd>{q.delayed}</dd>
                <dt>Paused</dt>
                <dd>{q.paused}</dd>
              </dl>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
