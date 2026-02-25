"use client";

import { useEffect, useState, useCallback } from "react";
import { useAdminToken } from "../AdminTokenProvider";

interface AuditLog {
  id: string;
  userId: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  details: Record<string, unknown> | null;
  createdAt: string;
  user?: { name: string; email: string };
}

export default function AuditLogsPage() {
  const token = useAdminToken();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const apiFetch = useCallback(
    (url: string, opts?: RequestInit) =>
      fetch(url, {
        ...opts,
        headers: { Authorization: `Bearer ${token}`, ...opts?.headers },
        credentials: "include",
      }),
    [token]
  );

  const fetchLogs = async (p: number) => {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/admin/audit-logs?page=${p}&limit=30`);
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs);
        setTotal(data.total);
        setPage(data.page);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs(1);
  }, []);

  const totalPages = Math.ceil(total / 30);

  return (
    <div className="p-6 md:p-8 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Audit Logs</h1>
        <p className="text-sm text-slate-500 mt-1">
          {total} total admin actions recorded
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-slate-500">Loading...</div>
        ) : logs.length === 0 ? (
          <div className="p-8 text-center text-slate-500">No audit logs yet.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {logs.map((log) => (
              <div key={log.id} className="px-4 py-3 flex items-start gap-3">
                <div className={`mt-1 w-2 h-2 rounded-full shrink-0 ${
                  log.action.includes("suspend") ? "bg-red-500" :
                  log.action.includes("create") ? "bg-emerald-500" :
                  log.action.includes("unsuspend") ? "bg-blue-500" :
                  "bg-slate-400"
                }`} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-900">
                    <span className="font-medium">{log.user?.name ?? "Unknown"}</span>
                    <span className="text-slate-500"> ({log.user?.email ?? log.userId})</span>
                    <span className="text-slate-600"> {log.action}</span>
                    <span className="text-slate-400"> on {log.resourceType}</span>
                    {log.resourceId && (
                      <span className="text-slate-400 text-xs ml-1">({log.resourceId.slice(0, 8)}...)</span>
                    )}
                  </p>
                  {log.details && (
                    <p className="text-xs text-slate-400 mt-0.5 truncate">
                      {JSON.stringify(log.details)}
                    </p>
                  )}
                </div>
                <span className="text-xs text-slate-400 shrink-0">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex justify-center gap-2 mt-4">
          <button
            onClick={() => fetchLogs(page - 1)}
            disabled={page <= 1}
            className="px-3 py-1 text-sm border rounded disabled:opacity-30"
          >
            Previous
          </button>
          <span className="text-sm text-slate-600 self-center">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => fetchLogs(page + 1)}
            disabled={page >= totalPages}
            className="px-3 py-1 text-sm border rounded disabled:opacity-30"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
