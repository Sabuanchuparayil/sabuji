"use client";

import { useCallback, useEffect, useState } from "react";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { messageFromApi } from "@/lib/errors";
import { notify } from "@/lib/notify";
import { useConfirm } from "@/hooks/use-confirm";

const EVENT_OPTIONS = [
  "content.published",
  "approval.status_changed",
  "alert.triggered",
  "strategy.generated",
  "content.created",
  "content.scheduled",
];

interface Endpoint {
  id: string;
  url: string;
  events: string[];
  isActive: boolean;
  failCount: number;
  lastSentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export default function DashboardWebhooksPage() {
  const { requestConfirm, dialog } = useConfirm();
  const apiFetch = useDashboardFetch();
  const [items, setItems] = useState<Endpoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [url, setUrl] = useState("");
  const [picked, setPicked] = useState<string[]>(["content.published"]);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editUrl, setEditUrl] = useState("");
  const [editEvents, setEditEvents] = useState<string[]>([]);
  const [secrets, setSecrets] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/api/webhooks");
      if (res.ok) {
        const data = await res.json();
        setItems(Array.isArray(data) ? data : []);
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    load();
  }, [load]);

  const create = async () => {
    if (!url.trim() || picked.length === 0) return;
    setCreating(true);
    try {
      const res = await apiFetch("/api/webhooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim(), events: picked }),
      });
      if (res.ok) {
        const ep = await res.json();
        if (ep.secret) setSecrets((s) => ({ ...s, [ep.id]: ep.secret }));
        notify.success("Webhook created — copy the secret now if shown");
        setUrl("");
        load();
      } else {
        const err = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, typeof err.error === "string" ? err.error : null));
      }
    } finally {
      setCreating(false);
    }
  };

  const saveEdit = async (id: string) => {
    const res = await apiFetch(`/api/webhooks/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: editUrl.trim(), events: editEvents }),
    });
    if (res.ok) {
      notify.success("Updated");
      setEditingId(null);
      load();
    } else {
      const err = await res.json().catch(() => ({}));
      notify.error(messageFromApi(res.status, typeof err.error === "string" ? err.error : null));
    }
  };

  const toggleActive = async (id: string, isActive: boolean) => {
    const res = await apiFetch(`/api/webhooks/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !isActive }),
    });
    if (res.ok) load();
  };

  const del = async (id: string) => {
    const ok = await requestConfirm({
      title: "Delete webhook",
      description: "Delete this webhook endpoint? Incoming events will stop being delivered here.",
      confirmLabel: "Delete",
      confirmVariant: "destructive",
    });
    if (!ok) return;
    const res = await apiFetch(`/api/webhooks/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      notify.success("Deleted");
      load();
    }
  };

  const test = async (id: string) => {
    const res = await apiFetch(`/api/webhooks/${encodeURIComponent(id)}/test`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) notify.success(`Test OK (${data.statusCode})`);
    else notify.error(data.error || messageFromApi(res.status, null));
  };

  if (loading) {
    return (
      <>
        {dialog}
        <div className="p-8 text-slate-500 dark:text-slate-400">Loading…</div>
      </>
    );
  }

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Webhooks</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Receive JSON POSTs for lifecycle events (HMAC signed).</p>
      </div>

      <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
        <h2 className="font-semibold text-slate-800 dark:text-slate-200">New endpoint</h2>
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://yourwebsite.com/webhook"
          className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500"
        />
        <div className="flex flex-wrap gap-2">
          {EVENT_OPTIONS.map((e) => (
            <label key={e} className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400">
              <input
                type="checkbox"
                checked={picked.includes(e)}
                onChange={() =>
                  setPicked((p) => (p.includes(e) ? p.filter((x) => x !== e) : [...p, e]))
                }
              />
              {e}
            </label>
          ))}
        </div>
        <button
          type="button"
          disabled={creating || !url.trim() || picked.length === 0}
          onClick={create}
          className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg disabled:opacity-50"
        >
          Create
        </button>
      </section>

      <div className="space-y-4">
        {items.map((w) => (
          <div key={w.id} className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-5 space-y-3">
            <div className="flex flex-wrap justify-between gap-2">
              <code className="text-xs bg-slate-100 dark:bg-slate-800 dark:text-slate-200 px-2 py-1 rounded break-all">{w.url}</code>
              <span className={`text-xs px-2 py-1 rounded ${w.isActive ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"}`}>
                {w.isActive ? "active" : "inactive"}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Events: {w.events.join(", ")}</p>
            <p className="text-xs text-slate-400 dark:text-slate-500">
              Fails: {w.failCount} · Last: {w.lastSentAt ? new Date(w.lastSentAt).toLocaleString() : "never"}
            </p>
            {secrets[w.id] && (
              <div>
                <p className="text-xs text-amber-800 font-medium">Secret (copy now)</p>
                <PasswordInput showToggle={false} readOnly value={secrets[w.id]} className="text-xs font-mono mt-1" />
              </div>
            )}
            {editingId === w.id ? (
              <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                <input
                  value={editUrl}
                  onChange={(e) => setEditUrl(e.target.value)}
                  className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 dark:text-slate-100"
                />
                <div className="flex flex-wrap gap-2">
                  {EVENT_OPTIONS.map((e) => (
                    <label key={e} className="text-xs flex items-center gap-1 text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={editEvents.includes(e)}
                        onChange={() =>
                          setEditEvents((p) => (p.includes(e) ? p.filter((x) => x !== e) : [...p, e]))
                        }
                      />
                      {e}
                    </label>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => saveEdit(w.id)} className="text-sm px-3 py-1.5 bg-indigo-600 text-white rounded-lg">
                    Save
                  </button>
                  <button type="button" onClick={() => setEditingId(null)} className="text-sm px-3 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800">
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(w.id);
                    setEditUrl(w.url);
                    setEditEvents([...w.events]);
                  }}
                  className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Edit
                </button>
                <button type="button" onClick={() => toggleActive(w.id, w.isActive)} className="text-xs text-slate-600 dark:text-slate-400 hover:underline">
                  {w.isActive ? "Pause" : "Activate"}
                </button>
                <button type="button" onClick={() => test(w.id)} className="text-xs text-slate-600 dark:text-slate-400 hover:underline">
                  Send test
                </button>
                <button type="button" onClick={() => del(w.id)} className="text-xs text-red-600 dark:text-red-400 hover:underline">
                  Delete
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
      {dialog}
    </div>
  );
}
