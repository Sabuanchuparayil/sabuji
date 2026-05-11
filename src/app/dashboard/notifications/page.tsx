"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { notify } from "@/lib/notify";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { EmptyState } from "@/components/ui/EmptyState";
import { queryKeys } from "@/lib/query-client";
import { isSafeInternalPath } from "@/lib/safe-callback-url";

interface Notification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

import type { NotifCat } from "@/lib/notification-utils";

import { notificationCategory } from "@/lib/notification-utils";

function safeNotifHref(link: string | null): string {
  if (!link) return "#";
  if (isSafeInternalPath(link)) return link;
  return "#";
}

const TABS: { id: NotifCat; label: string }[] = [
  { id: "all", label: "All" },
  { id: "system", label: "System" },
  { id: "content", label: "Content" },
  { id: "billing", label: "Billing" },
  { id: "team", label: "Team" },
];

const PAGE_SIZE = 40;

export default function NotificationsPage() {
  const apiFetch = useDashboardFetch();
  const queryClient = useQueryClient();
  const [fetchLimit, setFetchLimit] = useState(PAGE_SIZE);
  const [category, setCategory] = useState<NotifCat>("all");

  const { data: rows = [], isFetching } = useQuery({
    queryKey: queryKeys.notificationsHistory(fetchLimit),
    queryFn: async () => {
      const res = await apiFetch(`/api/notifications?limit=${fetchLimit}&offset=0`);
      if (!res.ok) return [] as Notification[];
      const data = await res.json();
      return (Array.isArray(data) ? data : []) as Notification[];
    },
  });

  const filtered = useMemo(
    () => (category === "all" ? rows : rows.filter((n) => notificationCategory(n.type) === category)),
    [rows, category],
  );

  const markRead = useCallback(
    async (id: string) => {
      try {
        await apiFetch(`/api/notifications/${id}/read`, { method: "PATCH" });
        await queryClient.invalidateQueries({ queryKey: ["notifications"] });
      } catch {
        notify.error("Failed to mark notification as read");
      }
    },
    [apiFetch, queryClient],
  );

  const markAllRead = useCallback(async () => {
    try {
      await apiFetch("/api/notifications/read-all", { method: "PATCH" });
      await queryClient.invalidateQueries({ queryKey: ["notifications"] });
    } catch {
      notify.error("Failed to mark all as read");
    }
  }, [apiFetch, queryClient]);

  const loadMore = () => {
    if (rows.length < fetchLimit) return;
    setFetchLimit((n) => n + PAGE_SIZE);
  };

  return (
    <div className="min-h-screen bg-dashboard-gradient p-6">
      <div className="max-w-2xl mx-auto">
        <Breadcrumb items={[{ label: "Dashboard", href: "/dashboard" }, { label: "Notifications" }]} />
        <div className="flex items-center justify-between gap-4 mb-6 mt-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Notifications</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Alerts across billing, content, and team activity.</p>
          </div>
          <button
            type="button"
            onClick={() => void markAllRead()}
            className="text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:underline shrink-0"
          >
            Mark all read
          </button>
        </div>

        <div className="flex flex-wrap gap-2 mb-4" role="tablist" aria-label="Notification categories">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={category === t.id}
              onClick={() => setCategory(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                category === t.id
                  ? "bg-indigo-600 text-white"
                  : "bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-400 hover:border-indigo-200 dark:hover:border-indigo-500/50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
          {isFetching && fetchLimit === PAGE_SIZE && rows.length === 0 ? (
            <p className="p-8 text-center text-slate-500 dark:text-slate-400 text-sm">Loading…</p>
          ) : filtered.length === 0 ? (
            <EmptyState embedded title="No notifications" description="You're all caught up — nothing to show in this view." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((n) => (
                <li key={n.id}>
                  <Link
                    href={safeNotifHref(n.link)}
                    onClick={() => {
                      if (!n.readAt) void markRead(n.id);
                    }}
                    className={`block px-4 py-4 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors ${!n.readAt ? "bg-indigo-50/40 dark:bg-indigo-950/30" : ""}`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <p className="font-medium text-slate-900 dark:text-slate-100 text-sm">{n.title}</p>
                      <span className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-slate-500 shrink-0">
                        {notificationCategory(n.type)}
                      </span>
                    </div>
                    {n.body && <p className="text-slate-600 dark:text-slate-400 text-sm line-clamp-3 break-words">{n.body}</p>}
                    <p className="text-slate-400 dark:text-slate-500 text-xs mt-2">
                      {new Date(n.createdAt).toLocaleString(undefined, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {rows.length >= fetchLimit && (
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 text-center">
              <button
                type="button"
                onClick={loadMore}
                disabled={isFetching}
                className="text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-50"
              >
                {isFetching ? "Loading…" : "Load more"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
