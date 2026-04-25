"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";

export default function InboxHubPage() {
  const apiFetch = useDashboardFetch();
  const [clients, setClients] = useState<Array<{ id: string; businessName: string }> | null>(null);

  useEffect(() => {
    apiFetch("/api/clients")
      .then((r) => (r.ok ? r.json() : []))
      .then((data: unknown) => {
        const arr = Array.isArray(data)
          ? data
          : Array.isArray((data as Record<string, unknown>)?.items)
            ? ((data as Record<string, unknown>).items as Array<{ id: string; businessName: string }>)
            : [];
        setClients(arr);
      })
      .catch(() => setClients([]));
  }, [apiFetch]);

  if (clients === null) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <div className="w-6 h-6 border-2 border-indigo-300 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm text-slate-400 mt-3">Loading brands...</p>
      </div>
    );
  }

  if (clients.length === 1) {
    if (typeof window !== "undefined") {
      window.location.replace(`/dashboard/${clients[0].id}/inbox`);
    }
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <div className="w-6 h-6 border-2 border-indigo-300 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm text-slate-400 mt-3">Opening Inbox…</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-semibold text-slate-900 dark:text-white mb-2">Social Inbox</h1>
      <p className="text-slate-600 dark:text-slate-400 mb-6">
        View comments, DMs, and mentions from connected Facebook and Instagram accounts.
      </p>

      {clients.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/40 p-8 text-center">
          <p className="text-slate-500 mb-4">Add a brand first to use the inbox.</p>
          <Link
            href="/dashboard/clients/new"
            className="inline-flex rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Add brand
          </Link>
        </div>
      ) : (
        <div className="space-y-2">
          {clients.map((c) => (
            <Link
              key={c.id}
              href={`/dashboard/${c.id}/inbox`}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/40 p-4 hover:border-indigo-200 dark:hover:border-indigo-800 hover:shadow-sm transition-all group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-600 text-sm font-bold shrink-0 group-hover:bg-indigo-100 dark:group-hover:bg-indigo-900">
                  {c.businessName.charAt(0).toUpperCase()}
                </span>
                <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{c.businessName}</span>
              </div>
              <svg
                className="w-4 h-4 text-slate-400 group-hover:text-indigo-500 shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
