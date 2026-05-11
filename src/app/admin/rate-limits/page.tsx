"use client";

import { useCallback, useEffect, useState } from "react";
import { useAdminToken } from "../AdminTokenProvider";
import { messageFromApi } from "@/lib/errors";
import { notify } from "@/lib/notify";

const ZONES = [
  { key: "LOGIN_RATE_LIMIT_MAX", label: "Auth: max login attempts / IP", hint: "Used by auth-service (also set LOGIN_RATE_LIMIT_WINDOW_MIN)." },
  { key: "LOGIN_RATE_LIMIT_WINDOW_MIN", label: "Auth: login window (minutes)", hint: "" },
  { key: "API_RATE_LIMIT_MAX", label: "Social service: max requests / IP / window", hint: "Per route group; window = API_RATE_LIMIT_WINDOW_SEC." },
  { key: "API_RATE_LIMIT_WINDOW_SEC", label: "Social API window (seconds)", hint: "" },
  { key: "AI_RATE_LIMIT_MAX", label: "Clients AI: max calls / user / window", hint: "Overrides per-endpoint defaults when set." },
  { key: "AI_RATE_LIMIT_WINDOW_MIN", label: "Clients AI window (minutes)", hint: "" },
  { key: "BFF_RATE_LIMIT_LOGIN_MAX", label: "Next.js BFF: login bucket max", hint: "Per IP when Upstash not used." },
  { key: "BFF_RATE_LIMIT_SOCIAL_MAX", label: "Next.js BFF: social proxy max / minute", hint: "" },
] as const;

export default function AdminRateLimitsPage() {
  const token = useAdminToken();
  const [settings, setSettings] = useState<{ key: string; label: string; maskedValue: string; source: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const [val, setVal] = useState("");
  const [saving, setSaving] = useState(false);

  const apiFetch = useCallback(
    (path: string, init?: RequestInit) =>
      fetch(path, {
        ...init,
        headers: { ...(init?.headers as Record<string, string>), Authorization: `Bearer ${token}` },
      }),
    [token]
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/api/admin/settings");
      if (res.ok) {
        const data = await res.json();
        setSettings(data.settings ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (key: string) => {
    if (!val.trim()) return;
    setSaving(true);
    try {
      const res = await apiFetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, value: val.trim() }),
      });
      if (res.ok) {
        notify.success("Saved — restart microservices or set matching env vars for live effect");
        setEditing(null);
        setVal("");
        load();
      } else {
        const err = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, typeof err.error === "string" ? err.error : null));
      }
    } catch {
      notify.error("Network error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-8 text-slate-500">Loading…</div>;

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Rate limits</h1>
        <p className="text-sm text-slate-500 mt-1">
          Configure rate limit thresholds for each service zone.
        </p>
        <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
          <p className="text-xs text-amber-800 font-medium">Important: Changes require service restart</p>
          <p className="text-xs text-amber-700 mt-1">
            Values saved here are stored in platform settings, but services read rate limits from <code className="bg-amber-100 px-1 rounded">process.env</code> at startup. After changing values, update the corresponding environment variables in your deployment platform (e.g. Railway) and restart the affected services.
          </p>
        </div>
      </div>
      <div className="space-y-3">
        {ZONES.map((z) => {
          const row = settings.find((s) => s.key === z.key);
          const configured = row && row.source !== "not_set";
          return (
            <div key={z.key} className="bg-white rounded-xl border border-slate-200 p-4">
              <p className="font-medium text-slate-800">{row?.label ?? z.label}</p>
              {z.hint && <p className="text-xs text-slate-500 mt-0.5">{z.hint}</p>}
              <p className="text-xs text-slate-500 mt-1">
                {configured ? `Current: ${row?.maskedValue} (${row?.source})` : "Not set — service defaults apply"}
              </p>
              {editing === z.key ? (
                <div className="mt-2 flex gap-2">
                  <input
                    value={val}
                    onChange={(e) => setVal(e.target.value)}
                    className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm"
                    placeholder="e.g. 30"
                  />
                  <button
                    type="button"
                    disabled={saving || !val.trim()}
                    onClick={() => save(z.key)}
                    className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg disabled:opacity-50"
                  >
                    Save
                  </button>
                  <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 text-sm border rounded-lg">
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setEditing(z.key);
                    setVal("");
                  }}
                  className="mt-2 text-xs text-indigo-600 hover:underline"
                >
                  {configured ? "Update" : "Set value"}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
