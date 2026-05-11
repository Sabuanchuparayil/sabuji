"use client";

import { useCallback, useEffect, useState } from "react";
import { notify } from "@/lib/notify";
import { useAdminToken } from "@/app/admin/AdminTokenProvider";
import { messageFromApi } from "@/lib/errors";

type Templates = {
  emailVerifySubject: string;
  emailVerifyHtml: string;
  registrationSubject: string;
  registrationHtml: string;
  whatsappText: string;
};

export default function PulseLeadTemplatesPage() {
  const token = useAdminToken();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tpl, setTpl] = useState<Templates | null>(null);

  const apiFetch = useCallback(
    async (path: string, opts?: RequestInit) => {
      const headers: Record<string, string> = {
        Authorization: `Bearer ${token}`,
        ...(opts?.headers as Record<string, string> | undefined),
      };
      if (opts?.body) headers["Content-Type"] = "application/json";
      return fetch(path, { ...opts, headers, credentials: "include" });
    },
    [token]
  );

  const load = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch("/api/admin/pulse-lead-templates");
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, data?.error));
        return;
      }
      const data = await res.json();
      setTpl({
        emailVerifySubject: String(data.emailVerifySubject ?? ""),
        emailVerifyHtml: String(data.emailVerifyHtml ?? ""),
        registrationSubject: String(data.registrationSubject ?? ""),
        registrationHtml: String(data.registrationHtml ?? ""),
        whatsappText: String(data.whatsappText ?? ""),
      });
    } catch {
      notify.error("Failed to load templates.");
    } finally {
      setLoading(false);
    }
  }, [apiFetch, token]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    if (!tpl || !token) return;
    setSaving(true);
    try {
      const res = await apiFetch("/api/admin/pulse-lead-templates", {
        method: "PUT",
        body: JSON.stringify(tpl),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, data?.error));
        return;
      }
      notify.success("Templates saved.");
      const data = await res.json();
      setTpl({
        emailVerifySubject: String(data.emailVerifySubject ?? ""),
        emailVerifyHtml: String(data.emailVerifyHtml ?? ""),
        registrationSubject: String(data.registrationSubject ?? ""),
        registrationHtml: String(data.registrationHtml ?? ""),
        whatsappText: String(data.whatsappText ?? ""),
      });
    } catch {
      notify.error("Save failed.");
    } finally {
      setSaving(false);
    }
  };

  if (!token) {
    return (
      <div className="p-8">
        <p className="text-slate-600">Sign in to manage templates.</p>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold text-slate-900">Pulse lead messages</h1>
      <p className="text-sm text-slate-500 mt-1 mb-6">
        Email templates for verification and registration links. WhatsApp text is for manual copy-paste when you message a
        prospect. Placeholders:{" "}
        <code className="text-xs bg-slate-100 px-1 rounded">{"{{name}} {{email}} {{brand}} {{businessName}} {{verifyUrl}} {{signupUrl}}"}</code>
      </p>

      {loading || !tpl ? (
        <p className="text-slate-500">Loading…</p>
      ) : (
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="font-semibold text-slate-900 mb-3">1. Email verification (sent when someone completes the chatbot)</h2>
            <label className="block text-sm text-slate-600 mb-1">Subject</label>
            <input
              className="w-full border rounded-lg px-3 py-2 text-sm mb-3"
              value={tpl.emailVerifySubject}
              onChange={(e) => setTpl((t) => (t ? { ...t, emailVerifySubject: e.target.value } : t))}
            />
            <label className="block text-sm text-slate-600 mb-1">HTML body</label>
            <textarea
              className="w-full border rounded-lg px-3 py-2 text-sm font-mono min-h-[140px]"
              value={tpl.emailVerifyHtml}
              onChange={(e) => setTpl((t) => (t ? { ...t, emailVerifyHtml: e.target.value } : t))}
            />
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="font-semibold text-slate-900 mb-3">
              2. Registration link (sent automatically after email is verified <em>and</em> the lead is approved)
            </h2>
            <label className="block text-sm text-slate-600 mb-1">Subject</label>
            <input
              className="w-full border rounded-lg px-3 py-2 text-sm mb-3"
              value={tpl.registrationSubject}
              onChange={(e) => setTpl((t) => (t ? { ...t, registrationSubject: e.target.value } : t))}
            />
            <label className="block text-sm text-slate-600 mb-1">HTML body</label>
            <textarea
              className="w-full border rounded-lg px-3 py-2 text-sm font-mono min-h-[160px]"
              value={tpl.registrationHtml}
              onChange={(e) => setTpl((t) => (t ? { ...t, registrationHtml: e.target.value } : t))}
            />
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="font-semibold text-slate-900 mb-3">3. WhatsApp (reference text — paste into your chat app)</h2>
            <textarea
              className="w-full border rounded-lg px-3 py-2 text-sm min-h-[100px]"
              value={tpl.whatsappText}
              onChange={(e) => setTpl((t) => (t ? { ...t, whatsappText: e.target.value } : t))}
            />
          </section>

          <button
            type="button"
            disabled={saving}
            onClick={() => void save()}
            className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save templates"}
          </button>
        </div>
      )}
    </div>
  );
}
