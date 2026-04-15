"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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

const ACTION_TYPES = [
  "create",
  "suspend",
  "unsuspend",
  "delete",
  "update",
  "patch",
  "plan",
  "credits",
];

export default function AuditLogsPage() {
  const token = useAdminToken();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [actorDraft, setActorDraft] = useState("");

  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const actor = searchParams.get("actor") ?? "";
  const actionType = searchParams.get("action") ?? "";
  const dateFrom = searchParams.get("from") ?? "";
  const dateTo = searchParams.get("to") ?? "";

  useEffect(() => {
    setActorDraft(actor);
  }, [actor]);

  const searchParamsString = searchParams.toString();
  const setQuery = useCallback(
    (updates: Record<string, string | null>, resetPage = true) => {
      const next = new URLSearchParams(searchParamsString);
      for (const [k, v] of Object.entries(updates)) {
        if (v == null || v === "") next.delete(k);
        else next.set(k, v);
      }
      if (resetPage) next.set("page", "1");
      router.replace(`/admin/audit-logs?${next.toString()}`);
    },
    [router, searchParamsString],
  );

  const apiFetch = useCallback(
    (url: string, opts?: RequestInit) =>
      fetch(url, {
        ...opts,
        headers: { Authorization: `Bearer ${token}`, ...opts?.headers },
        credentials: "include",
      }),
    [token],
  );

  const queryString = useMemo(() => {
    const q = new URLSearchParams();
    q.set("page", String(page));
    q.set("limit", "30");
    if (actor.trim()) q.set("actor", actor.trim());
    if (actionType.trim()) q.set("action", actionType.trim());
    if (dateFrom) q.set("from", dateFrom);
    if (dateTo) q.set("to", dateTo);
    return q.toString();
  }, [page, actor, actionType, dateFrom, dateTo]);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/admin/audit-logs?${queryString}`);
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs);
        setTotal(data.total);
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch, queryString]);

  useEffect(() => {
    void fetchLogs();
  }, [fetchLogs]);

  const totalPages = Math.ceil(total / 30);

  const goPage = (p: number) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("page", String(p));
    router.replace(`/admin/audit-logs?${next.toString()}`);
  };

  const applyActor = () => {
    if (actorDraft === actor) return;
    setQuery({ actor: actorDraft.trim() || null });
  };

  return (
    <div className="p-6 md:p-8 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Audit Logs</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{total} total admin actions recorded</p>
      </div>

      <div className="flex flex-wrap gap-3 mb-4">
        <input
          type="text"
          placeholder="Filter by actor (name or email)…"
          aria-label="Filter by actor name or email"
          value={actorDraft}
          onChange={(e) => setActorDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && applyActor()}
          className="px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-lg text-sm min-w-[12rem] flex-1 bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-blue-500 dark:focus:border-blue-400 outline-none"
        />
        <button type="button" onClick={applyActor} className="px-3 py-2 text-sm font-medium border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700">
          Apply
        </button>
        <select
          value={actionType}
          aria-label="Filter by action type"
          onChange={(e) => setQuery({ action: e.target.value || null }, true)}
          className="px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 outline-none"
        >
          <option value="">All actions</option>
          {ACTION_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <input
          type="date"
          aria-label="Filter from date"
          value={dateFrom}
          onChange={(e) => setQuery({ from: e.target.value || null }, true)}
          className="px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 outline-none"
        />
        <input
          type="date"
          aria-label="Filter to date"
          value={dateTo}
          onChange={(e) => setQuery({ to: e.target.value || null }, true)}
          className="px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 outline-none"
        />
      </div>

      <div className="bg-white dark:bg-slate-900/95 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-slate-500 dark:text-slate-400">Loading...</div>
        ) : logs.length === 0 ? (
          <div className="p-8 text-center text-slate-500 dark:text-slate-400">No audit logs match these filters.</div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {logs.map((log) => (
              <div key={log.id} className="px-4 py-3 flex items-start gap-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                <div
                  className={`mt-1 w-2 h-2 rounded-full shrink-0 ${
                    log.action.includes("suspend")
                      ? "bg-red-500"
                      : log.action.includes("create")
                        ? "bg-emerald-500"
                        : log.action.includes("unsuspend")
                          ? "bg-blue-500"
                          : "bg-slate-400"
                  }`}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-900 dark:text-slate-100">
                    <span className="font-medium">{log.user?.name ?? "Unknown"}</span>
                    <span className="text-slate-500 dark:text-slate-400"> ({log.user?.email ?? log.userId})</span>
                    <span className="text-slate-600 dark:text-slate-300"> {log.action}</span>
                    <span className="text-slate-400 dark:text-slate-500"> on {log.resourceType}</span>
                    {log.resourceId && <span className="text-slate-400 dark:text-slate-500 text-xs ml-1">({log.resourceId.slice(0, 8)}...)</span>}
                  </p>
                  {log.details && (
                    <button
                      type="button"
                      onClick={() => setExpandedId((id) => (id === log.id ? null : log.id))}
                      aria-expanded={expandedId === log.id}
                      className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline mt-1"
                    >
                      {expandedId === log.id ? "Hide details" : "View details"}
                    </button>
                  )}
                  {expandedId === log.id && log.details && (
                    <pre className="text-xs bg-slate-50 dark:bg-slate-800/80 dark:text-slate-200 p-2 rounded mt-1 max-h-40 overflow-auto border border-slate-100 dark:border-slate-700">
                      {JSON.stringify(log.details, null, 2)}
                    </pre>
                  )}
                </div>
                <span className="text-xs text-slate-400 dark:text-slate-500 shrink-0">{new Date(log.createdAt).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex justify-center gap-2 mt-4">
          <button
            type="button"
            onClick={() => goPage(page - 1)}
            disabled={page <= 1}
            className="px-3 py-1 text-sm border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-30"
          >
            Previous
          </button>
          <span className="text-sm text-slate-600 dark:text-slate-300 self-center">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            onClick={() => goPage(page + 1)}
            disabled={page >= totalPages}
            className="px-3 py-1 text-sm border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-30"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
