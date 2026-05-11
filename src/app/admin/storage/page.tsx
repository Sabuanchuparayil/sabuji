"use client";

import { useCallback, useEffect, useState } from "react";
import { useAdminToken } from "../AdminTokenProvider";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { messageFromApi } from "@/lib/errors";
import { notify } from "@/lib/notify";
import { useConfirm } from "@/hooks/use-confirm";

const KEYS: { key: string; label: string; secret: boolean; placeholder?: string }[] = [
  { key: "AWS_S3_BUCKET", label: "S3 bucket", secret: false, placeholder: "my-bucket" },
  { key: "AWS_ACCESS_KEY_ID", label: "AWS access key ID", secret: true, placeholder: "AKIA…" },
  { key: "AWS_SECRET_ACCESS_KEY", label: "AWS secret access key", secret: true, placeholder: "Secret key" },
  { key: "AWS_REGION", label: "AWS region", secret: false, placeholder: "us-east-1" },
  { key: "AWS_S3_PUBLIC_URL", label: "CDN / public base URL (optional)", secret: false, placeholder: "https://cdn.yourdomain.com" },
  { key: "UPLOAD_DIR", label: "Local upload dir (relative to app root)", secret: false, placeholder: "public/uploads" },
];

export default function AdminStoragePage() {
  const { requestConfirm, dialog } = useConfirm();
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
        headers: {
          ...(init?.headers as Record<string, string>),
          Authorization: `Bearer ${token}`,
        },
      }),
    [token]
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/api/admin/settings");
      if (!res.ok) {
        notify.error(messageFromApi(res.status, null));
        return;
      }
      const data = await res.json();
      const rows = (data.settings ?? []) as { key: string; label: string; maskedValue: string; source: string }[];
      setSettings(rows.filter((s) => KEYS.some((k) => k.key === s.key)));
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
        notify.success("Saved");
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

  const remove = async (key: string) => {
    const ok = await requestConfirm({
      title: "Remove setting",
      description: "Remove this value from the database?",
      confirmLabel: "Remove",
      confirmVariant: "destructive",
    });
    if (!ok) return;
    const res = await apiFetch(`/api/admin/settings/${encodeURIComponent(key)}`, { method: "DELETE" });
    if (res.ok) {
      notify.success("Removed");
      load();
    } else {
      const err = await res.json().catch(() => ({}));
      notify.error(messageFromApi(res.status, typeof err.error === "string" ? err.error : null));
    }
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
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">File storage</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Configure S3 or local uploads. The Next.js upload route reads these from platform settings (or environment
          variables).
        </p>
      </div>
      <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-xl p-4 text-sm text-amber-900 dark:text-amber-100 space-y-2">
        <p>
          When all of <strong>bucket</strong>, <strong>access key</strong>, and <strong>secret</strong> are set, uploads use S3.
          Otherwise files are stored under <code className="bg-amber-100 dark:bg-amber-900/50 px-1 rounded">UPLOAD_DIR</code>.
        </p>
        <p className="text-amber-950/90 dark:text-amber-200/90">
          On <strong>Railway</strong>, the app filesystem is ephemeral unless you attach a volume: URLs like{" "}
          <code className="bg-amber-100 dark:bg-amber-900/50 px-1 rounded">/uploads/…</code> often return <strong>404</strong> after a redeploy if you rely on local disk only.
          Prefer <strong>S3</strong> (or map <code className="bg-amber-100 dark:bg-amber-900/50 px-1 rounded">UPLOAD_DIR</code> to a mounted volume) for production media.
        </p>
      </div>
      <div className="space-y-3">
        {KEYS.map((def) => {
          const row = settings.find((s) => s.key === def.key);
          const configured = row && row.source !== "not_set";
          return (
            <div key={def.key} className="bg-white dark:bg-slate-900/95 rounded-xl border border-slate-200 dark:border-slate-700 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium text-slate-800 dark:text-slate-100">{def.label}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {configured ? `${row?.maskedValue} · ${row?.source}` : "Not set"}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(def.key);
                      setVal("");
                    }}
                    className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                  >
                    {configured ? "Update" : "Set"}
                  </button>
                  {configured && row?.source === "database" && (
                    <button
                      type="button"
                      onClick={() => remove(def.key)}
                      className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
              {editing === def.key && (
                <div className="mt-3 flex flex-col gap-2">
                  {def.secret ? (
                    <PasswordInput
                      value={val}
                      onChange={(e) => setVal(e.target.value)}
                      placeholder={def.placeholder ?? "Enter value"}
                      className="border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 focus:ring-blue-500 dark:focus:ring-blue-400"
                    />
                  ) : (
                    <input
                      value={val}
                      onChange={(e) => setVal(e.target.value)}
                      placeholder={def.placeholder ?? ""}
                      className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-blue-500 dark:focus:border-blue-400 outline-none"
                    />
                  )}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={saving || !val.trim()}
                      onClick={() => save(def.key)}
                      className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 disabled:opacity-50"
                    >
                      Save
                    </button>
                    <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 text-sm border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700">
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {dialog}
    </div>
  );
}
