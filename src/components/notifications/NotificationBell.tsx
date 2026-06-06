"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { queryKeys } from "@/lib/query-client";

interface Notification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

import { isSafeInternalPath } from "@/lib/safe-callback-url";
import { notificationCategory, type NotifCat } from "@/lib/notification-utils";
import { notify } from "@/lib/notify";

const BELL_TABS: { id: NotifCat; label: string }[] = [
  { id: "all", label: "All" },
  { id: "content", label: "Content" },
  { id: "billing", label: "Billing" },
  { id: "team", label: "Team" },
  { id: "system", label: "System" },
];

export function NotificationBell() {
  const apiFetch = useDashboardFetch();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<NotifCat>("all");
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const {
    data: unreadData,
    refetch: refetchUnreadCount,
  } = useQuery({
    queryKey: queryKeys.notificationUnread(),
    queryFn: async () => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        const prev = queryClient.getQueryData<number>(queryKeys.notificationUnread());
        return typeof prev === "number" ? prev : 0;
      }
      const res = await apiFetch("/api/notifications/unread-count");
      if (res.status === 401) {
        throw new Error("UNAUTHORIZED");
      }
      if (!res.ok) {
        throw new Error(`COUNT_${res.status}`);
      }
      const data = await res.json();
      return (data.count ?? 0) as number;
    },
    refetchInterval: (query) => {
      const err = query.state.error;
      if (err instanceof Error && err.message === "UNAUTHORIZED") return false;
      return 30_000;
    },
    refetchIntervalInBackground: false,
    retry: (failureCount, error) => {
      if (error instanceof Error && error.message === "UNAUTHORIZED") return false;
      return failureCount < 2;
    },
  });

  const count = unreadData ?? 0;

  const listQuery = useQuery({
    queryKey: queryKeys.notificationsList(),
    queryFn: async () => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        return [] as Notification[];
      }
      const res = await apiFetch("/api/notifications?limit=20");
      if (!res.ok) return [] as Notification[];
      const data = await res.json();
      return (Array.isArray(data) ? data : []) as Notification[];
    },
    enabled: open,
    staleTime: 0,
  });

  const list = listQuery.data ?? [];
  const filtered =
    category === "all" ? list : list.filter((n) => notificationCategory(n.type) === category);
  const loading = open && listQuery.isFetching;

  useEffect(() => {
    const poll = () => void refetchUnreadCount();
    const onVis = () => poll();
    const onFocus = () => poll();
    const onOnline = () => poll();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onOnline);
    };
  }, [refetchUnreadCount]);

  const panelStyle = useMemo<React.CSSProperties>(() => {
    if (!open || !buttonRef.current) return {};
    const rect = buttonRef.current.getBoundingClientRect();
    const panelWidth = 320;
    let left = rect.right - panelWidth;
    if (left < 8) left = 8;
    if (left + panelWidth > window.innerWidth - 8) left = window.innerWidth - panelWidth - 8;
    return { top: rect.bottom + 4, left };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const markRead = async (id: string) => {
    try {
      await apiFetch(`/api/notifications/${id}/read`, { method: "PATCH" });
      queryClient.setQueryData(queryKeys.notificationsList(), (prev: Notification[] | undefined) =>
        (prev ?? []).map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n)),
      );
      queryClient.setQueryData(queryKeys.notificationUnread(), (c: number | undefined) =>
        Math.max(0, (c ?? count) - 1),
      );
    } catch {
      notify.error("Could not mark notification as read");
    }
  };

  const markAllRead = async () => {
    try {
      await apiFetch("/api/notifications/read-all", { method: "PATCH" });
      queryClient.setQueryData(queryKeys.notificationsList(), (prev: Notification[] | undefined) =>
        (prev ?? []).map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })),
      );
      queryClient.setQueryData(queryKeys.notificationUnread(), 0);
      void queryClient.invalidateQueries({ queryKey: ["notifications", "history"] });
    } catch {
      notify.error("Could not mark all as read");
    }
  };

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="relative p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
        aria-label={`Pulse Alerts${count > 0 ? ` (${count} unread)` : ""}`}
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
        {count > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] text-[10px] font-bold bg-red-500 text-white rounded-full flex items-center justify-center px-1">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-[9998]" onClick={() => setOpen(false)} aria-hidden />
          <div
            ref={panelRef}
            className="fixed w-80 max-h-[26rem] bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden z-[9999] flex flex-col"
            style={panelStyle}
          >
            <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
              <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm">Notifications</h3>
              {count > 0 && (
                <button type="button" onClick={() => void markAllRead()} className="text-xs text-indigo-600 hover:underline shrink-0">
                  Mark all read
                </button>
              )}
            </div>
            <div className="px-2 py-2 border-b border-slate-100 dark:border-slate-800 flex flex-wrap gap-1" role="tablist" aria-label="Notification categories">
              {BELL_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={category === t.id}
                  onClick={() => setCategory(t.id)}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-medium ${
                    category === t.id ? "bg-indigo-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="max-h-56 overflow-y-auto flex-1">
              {loading ? (
                <div className="p-6 text-center text-slate-500 text-sm">Loading…</div>
              ) : filtered.length === 0 ? (
                <div className="p-6 text-center text-slate-500 text-sm">No notifications in this tab.</div>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filtered.map((n) => (
                    <li key={n.id}>
                      <Link
                        href={n.link && isSafeInternalPath(n.link) ? n.link : "/dashboard/notifications"}
                        onClick={() => {
                          if (!n.readAt) void markRead(n.id);
                          setOpen(false);
                        }}
                        className={`block px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors ${!n.readAt ? "bg-indigo-50/50 dark:bg-indigo-950/40" : ""}`}
                      >
                        <p className="font-medium text-slate-900 dark:text-slate-100 text-sm truncate">{n.title}</p>
                        {n.body && (
                          <p className="text-slate-600 dark:text-slate-400 text-xs mt-0.5 line-clamp-2 break-words">{n.body}</p>
                        )}
                        <p className="text-slate-400 text-[10px] mt-1">
                          {new Date(n.createdAt).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="border-t border-slate-100 dark:border-slate-800 px-3 py-2">
              <Link
                href="/dashboard/notifications"
                onClick={() => setOpen(false)}
                className="text-xs font-medium text-indigo-600 hover:underline"
              >
                View all
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
