"use client";

import { useCallback, useEffect, useState } from "react";
import { useAdminToken } from "../AdminTokenProvider";
import { messageFromApi } from "@/lib/errors";
import { toast } from "sonner";

interface WebhookRow {
  id: string;
  agencyId: string;
  url: string;
  events: string[];
  isActive: boolean;
  failCount: number;
  lastSentAt: string | null;
  createdAt: string;
}

export default function AdminWebhooksPage() {
  const token = useAdminToken();
  const [items, setItems] = useState<WebhookRow[]>([]);
  const [agencies, setAgencies] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [wRes, aRes] = await Promise.all([
        fetch("/api/admin/webhooks", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/admin/agencies?limit=200", { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (wRes.ok) {
        const data = await wRes.json();
        setItems(Array.isArray(data.items) ? data.items : []);
      } else {
        toast.error(messageFromApi(wRes.status, null));
      }
      if (aRes.ok) {
        const data = await aRes.json();
        const map: Record<string, string> = {};
        for (const a of data.items ?? []) {
          map[a.id] = a.name;
        }
        setAgencies(map);
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const disable = async (id: string) => {
    if (!confirm("Force-disable this webhook endpoint?")) return;
    const res = await fetch(`/api/admin/webhooks/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      toast.success("Webhook disabled");
      load();
    } else {
      const err = await res.json().catch(() => ({}));
      toast.error(messageFromApi(res.status, typeof err.error === "string" ? err.error : null));
    }
  };

  const filtered = items.filter((w) => {
    if (!filter.trim()) return true;
    const q = filter.toLowerCase();
    return (
      w.url.toLowerCase().includes(q) ||
      w.agencyId.toLowerCase().includes(q) ||
      (agencies[w.agencyId] ?? "").toLowerCase().includes(q) ||
      w.events.some((e) => e.toLowerCase().includes(q))
    );
  });

  if (loading) return <div className="p-8 text-slate-500">Loading…</div>;

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Webhooks (all agencies)</h1>
        <p className="text-sm text-slate-500 mt-1">Platform-wide view of outbound webhook endpoints.</p>
      </div>
      <input
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Filter by URL, agency, event…"
        className="w-full max-w-md border border-slate-300 rounded-lg px-3 py-2 text-sm"
      />
      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-2">Agency</th>
              <th className="px-4 py-2">URL</th>
              <th className="px-4 py-2">Events</th>
              <th className="px-4 py-2">Active</th>
              <th className="px-4 py-2">Fails</th>
              <th className="px-4 py-2">Last sent</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                  No webhooks
                </td>
              </tr>
            ) : (
              filtered.map((w) => (
                <tr key={w.id} className="hover:bg-slate-50/80">
                  <td className="px-4 py-2">
                    <div className="font-medium text-slate-800">{agencies[w.agencyId] ?? w.agencyId.slice(0, 8)}</div>
                    <div className="text-[10px] text-slate-400 font-mono">{w.agencyId}</div>
                  </td>
                  <td className="px-4 py-2 max-w-xs truncate text-slate-600" title={w.url}>
                    {w.url}
                  </td>
                  <td className="px-4 py-2 text-xs text-slate-500">{w.events.join(", ")}</td>
                  <td className="px-4 py-2">{w.isActive ? "Yes" : "No"}</td>
                  <td className="px-4 py-2">{w.failCount}</td>
                  <td className="px-4 py-2 text-xs text-slate-500">
                    {w.lastSentAt ? new Date(w.lastSentAt).toLocaleString() : "—"}
                  </td>
                  <td className="px-4 py-2">
                    {w.isActive && (
                      <button
                        type="button"
                        onClick={() => disable(w.id)}
                        className="text-xs text-red-600 hover:underline"
                      >
                        Disable
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
