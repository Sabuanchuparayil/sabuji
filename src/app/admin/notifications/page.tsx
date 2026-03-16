"use client";

import { useEffect, useState, useCallback } from "react";
import { useAdminToken } from "../AdminTokenProvider";

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
  metadata?: Record<string, unknown>;
}

export default function NotificationsPage() {
  const token = useAdminToken();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  const apiFetch = useCallback(
    (url: string, opts?: RequestInit) =>
      fetch(url, {
        ...opts,
        headers: { Authorization: `Bearer ${token}`, ...opts?.headers },
        credentials: "include",
      }),
    [token]
  );

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const [nRes, cRes] = await Promise.all([
        apiFetch("/api/notifications"),
        apiFetch("/api/notifications/unread-count"),
      ]);
      if (nRes.ok) {
        const data = await nRes.json();
        setNotifications(Array.isArray(data) ? data : data.notifications ?? []);
      }
      if (cRes.ok) {
        const data = await cRes.json();
        setUnreadCount(data.count ?? data.unreadCount ?? 0);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const markAllRead = async () => {
    await apiFetch("/api/notifications/read-all", { method: "PATCH" });
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
  };

  const markRead = async (id: string) => {
    await apiFetch(`/api/notifications/${id}/read`, { method: "PATCH" });
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const typeColor = (type: string) => {
    if (type.includes("error") || type.includes("fail")) return "bg-red-500";
    if (type.includes("success") || type.includes("complete")) return "bg-emerald-500";
    if (type.includes("warn")) return "bg-amber-500";
    return "bg-indigo-500";
  };

  return (
    <div className="p-6 md:p-8 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Notifications</h1>
          <p className="text-sm text-slate-500 mt-1">
            {unreadCount > 0
              ? `${unreadCount} unread notification${unreadCount > 1 ? "s" : ""}`
              : "All caught up"}
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            onClick={markAllRead}
            className="px-4 py-2 text-sm font-medium text-indigo-600 bg-indigo-50 rounded-lg hover:bg-indigo-100 transition-colors"
          >
            Mark all read
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-slate-500">Loading...</div>
        ) : notifications.length === 0 ? (
          <div className="p-8 text-center text-slate-500">No notifications yet.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`px-4 py-3 flex items-start gap-3 transition-colors ${
                  n.read ? "" : "bg-indigo-50/30"
                }`}
              >
                <div className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${typeColor(n.type)}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-900">
                    <span className={n.read ? "font-normal" : "font-semibold"}>
                      {n.title || n.type}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{n.message}</p>
                  <p className="text-xs text-slate-400 mt-1">
                    {new Date(n.createdAt).toLocaleString()}
                  </p>
                </div>
                {!n.read && (
                  <button
                    onClick={() => markRead(n.id)}
                    className="px-2 py-1 text-xs text-indigo-600 hover:text-indigo-800 shrink-0"
                  >
                    Mark read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
