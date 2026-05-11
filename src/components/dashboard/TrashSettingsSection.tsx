"use client";

import { useCallback, useEffect, useState } from "react";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { notify } from "@/lib/notify";
import { messageFromApi } from "@/lib/errors";
import { ResponsiveTable } from "@/components/ui/ResponsiveTable";

type Brand = { id: string; businessName: string };
export type TrashRow = {
  id: string;
  title: string | null;
  caption: string | null;
  platform: string;
  scheduledAt: string | null;
  deletedAt: string | null;
};

export function TrashSettingsSection({ canEditClients }: { canEditClients: boolean }) {
  const apiFetch = useDashboardFetch();
  const [brands, setBrands] = useState<Brand[]>([]);
  const [clientId, setClientId] = useState("");
  const [rows, setRows] = useState<TrashRow[]>([]);
  const [loadingBrands, setLoadingBrands] = useState(true);
  const [loadingTrash, setLoadingTrash] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  useEffect(() => {
    if (!canEditClients) {
      setLoadingBrands(false);
      return;
    }
    void apiFetch("/api/clients?limit=200")
      .then((r) => r.json())
      .then((data) => {
        const list: Brand[] = Array.isArray(data) ? data : data?.items ?? [];
        setBrands(list);
        setClientId((prev) => prev || (list[0]?.id ?? ""));
      })
      .catch(() => setBrands([]))
      .finally(() => setLoadingBrands(false));
  }, [apiFetch, canEditClients]);

  const loadTrash = useCallback(async () => {
    if (!clientId) {
      setRows([]);
      return;
    }
    setLoadingTrash(true);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/content?trash=1&limit=100`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify.error(messageFromApi(res.status, (data as { error?: string })?.error));
        setRows([]);
        return;
      }
      const list = Array.isArray(data) ? data : (data as { items?: TrashRow[] }).items;
      setRows(Array.isArray(list) ? list : []);
    } catch {
      notify.error("Could not load trash.");
      setRows([]);
    } finally {
      setLoadingTrash(false);
    }
  }, [apiFetch, clientId]);

  useEffect(() => {
    void loadTrash();
  }, [loadTrash]);

  const restore = async (contentId: string) => {
    setRestoringId(contentId);
    const prev = rows;
    setRows((r) => r.filter((item) => item.id !== contentId));
    try {
      const res = await apiFetch(`/api/clients/${clientId}/content/${contentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restore: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setRows(prev);
        notify.error(messageFromApi(res.status, (data as { error?: string })?.error));
        return;
      }
      notify.success("Post restored");
    } catch {
      setRows(prev);
      notify.error("Failed to restore post.");
    } finally {
      setRestoringId(null);
    }
  };

  if (!canEditClients) {
    return (
      <section id="settings-trash" className="bg-white/95 dark:bg-slate-900/95 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6 scroll-mt-6">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2">Trash</h2>
        <p className="text-sm text-[var(--text-secondary)]">You don&apos;t have permission to restore deleted posts.</p>
      </section>
    );
  }

  return (
    <section id="settings-trash" className="bg-white/95 dark:bg-slate-900/95 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6 scroll-mt-6">
      <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-1">Trash</h2>
      <p className="text-sm text-[var(--text-secondary)] mb-4">
        Soft-deleted calendar posts (30-day retention). Restore a post to bring it back to your calendar.
      </p>

      {loadingBrands ? (
        <p className="text-sm text-slate-500">Loading brands…</p>
      ) : brands.length === 0 ? (
        <p className="text-sm text-[var(--text-secondary)]">Create a brand first to manage trash.</p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3 items-end">
            <label className="block text-sm">
              <span className="text-slate-600 dark:text-slate-400 font-medium">Brand</span>
              <select
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="mt-1 block w-full min-w-[220px] rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              >
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.businessName}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => void loadTrash()}
              disabled={loadingTrash}
              className="rounded-lg border border-slate-200 dark:border-slate-600 px-3 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              {loadingTrash ? "Refreshing…" : "Refresh"}
            </button>
          </div>

          {loadingTrash && rows.length === 0 ? (
            <p className="text-sm text-slate-500">Loading trash…</p>
          ) : (
            <ResponsiveTable<TrashRow>
              rows={rows}
              rowKey={(r) => r.id}
              empty={
                <span className="text-[var(--text-secondary)]">No deleted posts for this brand.</span>
              }
              columns={[
                {
                  key: "post",
                  header: "Post",
                  render: (r) => (
                    <div>
                      <div className="font-medium text-slate-900 dark:text-slate-100">{r.title || "Untitled"}</div>
                      {(r.caption ?? "").trim().length > 0 && (
                        <p className="text-xs text-[var(--text-secondary)] line-clamp-2 mt-1 whitespace-pre-wrap">{r.caption}</p>
                      )}
                    </div>
                  ),
                },
                {
                  key: "platform",
                  header: "Platform",
                  render: (r) => <span className="capitalize">{r.platform}</span>,
                },
                {
                  key: "deleted",
                  header: "Removed",
                  render: (r) => (
                    <span className="text-xs text-[var(--text-secondary)]">
                      {r.deletedAt ? new Date(r.deletedAt).toLocaleString() : "—"}
                    </span>
                  ),
                },
                {
                  key: "actions",
                  header: "",
                  className: "w-[120px]",
                  render: (r) => (
                    <button
                      type="button"
                      disabled={restoringId === r.id}
                      onClick={() => void restore(r.id)}
                      className="text-sm font-medium text-indigo-600 hover:text-indigo-700 disabled:opacity-50"
                    >
                      {restoringId === r.id ? "Restoring…" : "Restore"}
                    </button>
                  ),
                },
              ]}
            />
          )}
        </div>
      )}
    </section>
  );
}
