"use client";

import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import Link from "next/link";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";

interface Notification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export function NotificationBell() {
  const apiFetch = useDashboardFetch();
  const [count, setCount] = useState<number>(0);
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);

  const consecutiveFailsRef = useRef(0);
  const backoffRef = useRef(60_000);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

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

  const fetchCount = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    if (consecutiveFailsRef.current >= 5) return;
    try {
      const res = await apiFetch("/api/notifications/unread-count");
      if (res.ok) {
        consecutiveFailsRef.current = 0;
        backoffRef.current = 60_000;
        const data = await res.json();
        setCount(data.count ?? 0);
      } else if (res.status === 401) {
        consecutiveFailsRef.current = 5;
      } else {
        consecutiveFailsRef.current++;
        backoffRef.current = Math.min(backoffRef.current * 2, 300_000);
      }
    } catch {
      consecutiveFailsRef.current++;
      backoffRef.current = Math.min(backoffRef.current * 2, 300_000);
    }
  }, [apiFetch]);

  const fetchList = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setList([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch("/api/notifications?limit=20");
      if (res.ok) {
        const data = await res.json();
        setList(Array.isArray(data) ? data : []);
      }
    } catch {
      setList([]);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    fetchCount();
    const poll = () => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      fetchCount();
    };
    const intervalMs = 12_000;
    const id = setInterval(poll, intervalMs);
    const onVis = () => {
      consecutiveFailsRef.current = 0;
      backoffRef.current = 60_000;
      poll();
    };
    const onFocus = () => poll();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onFocus);
    const onOnline = () => {
      consecutiveFailsRef.current = 0;
      backoffRef.current = 60_000;
      fetchCount();
    };
    window.addEventListener("online", onOnline);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onOnline);
    };
  }, [fetchCount]);

  useEffect(() => {
    if (open) fetchList();
  }, [open, fetchList]);

  const markRead = async (id: string) => {
    try {
      await apiFetch(`/api/notifications/${id}/read`, { method: "PATCH" });
      setList((prev) => prev.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n)));
      setCount((c) => Math.max(0, c - 1));
    } catch {
      // ignore
    }
  };

  const markAllRead = async () => {
    try {
      await apiFetch("/api/notifications/read-all", { method: "PATCH" });
      setList((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })));
      setCount(0);
    } catch {
      // ignore
    }
  };

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="relative p-2 rounded-lg hover:bg-slate-100 text-slate-600 transition-colors"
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
            className="fixed w-80 max-h-96 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden z-[9999]"
            style={panelStyle}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-semibold text-slate-900 text-sm">Pulse Alerts</h3>
              {count > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="text-xs text-indigo-600 hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>
            <div className="max-h-72 overflow-y-auto">
              {loading ? (
                <div className="p-6 text-center text-slate-500 text-sm">Loading…</div>
              ) : list.length === 0 ? (
                <div className="p-6 text-center text-slate-500 text-sm">No pulse alerts yet.</div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {list.map((n) => (
                    <li key={n.id}>
                      <Link
                        href={n.link || "#"}
                        onClick={() => {
                          if (!n.readAt) markRead(n.id);
                          setOpen(false);
                        }}
                        className={`block px-4 py-3 hover:bg-slate-50 transition-colors ${!n.readAt ? "bg-indigo-50/50" : ""}`}
                      >
                        <p className="font-medium text-slate-900 text-sm truncate">{n.title}</p>
                        {n.body && <p className="text-slate-600 text-xs mt-0.5 line-clamp-2 break-words">{n.body}</p>}
                        <p className="text-slate-400 text-[10px] mt-1">
                          {new Date(n.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
