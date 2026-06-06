"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { notify } from "@/lib/notify";
import { useAdminToken } from "@/app/admin/AdminTokenProvider";
import { messageFromApi } from "@/lib/errors";

type EmailTemplate = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  subject: string;
  htmlBody: string;
  enabled: boolean;
  variables: string[] | null;
  category: string;
  updatedAt: string;
};

function parseVariables(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.filter((v): v is string => typeof v === "string");
  return [];
}

export default function EmailTemplatesPage() {
  const token = useAdminToken();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [draft, setDraft] = useState<EmailTemplate | null>(null);
  const [testEmail, setTestEmail] = useState("");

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
      const res = await apiFetch("/api/admin/email-templates");
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, data?.error));
        return;
      }
      const data = (await res.json()) as EmailTemplate[];
      const normalized = data.map((t) => ({
        ...t,
        variables: parseVariables(t.variables),
      }));
      setTemplates(normalized);
      if (!selectedSlug && normalized.length > 0) {
        setSelectedSlug(normalized[0].slug);
        setDraft(normalized[0]);
      } else if (selectedSlug) {
        const match = normalized.find((t) => t.slug === selectedSlug);
        if (match) setDraft(match);
      }
    } catch {
      notify.error("Failed to load email templates.");
    } finally {
      setLoading(false);
    }
  }, [apiFetch, token, selectedSlug]);

  useEffect(() => {
    void load();
  }, [load]);

  const selectTemplate = (t: EmailTemplate) => {
    setSelectedSlug(t.slug);
    setDraft({ ...t });
  };

  const previewHtml = useMemo(() => {
    if (!draft) return "";
    let html = draft.htmlBody;
    const origin = typeof window !== "undefined" ? window.location.origin : "https://www.sabujipro.com";
    const samples: Record<string, string> = {
      name: "Alex",
      brandName: "Sample Brand Co.",
      industry: "Technology",
      dashboardUrl: `${origin}/dashboard/sample`,
      email: "alex@example.com",
      agencyName: "Alex's Workspace",
      loginUrl: `${origin}/auth/login`,
      helpUrl: `${origin}/help`,
      featuresUrl: `${origin}/features`,
      type: "Marketing Strategy",
      viewUrl: `${origin}/dashboard/sample/strategy`,
      platform: "Instagram",
      postCount: "5",
      studioUrl: `${origin}/dashboard/sample/studio`,
      inviteeName: "Alex",
      inviterName: "Jordan",
      teamName: "Sample Agency",
      role: "Editor",
      acceptUrl: `${origin}/auth/accept-agency-invite?token=preview`,
      score: "72",
      competitorCount: "3",
      reportUrl: `${origin}/dashboard/sample/competitors`,
      brand: "Sabuji",
    };
    for (const [key, value] of Object.entries(samples)) {
      const pattern = new RegExp(`\\{\\{${key}\\}\\}`, "g");
      html = html.replace(pattern, value);
    }
    return html;
  }, [draft]);

  const save = async () => {
    if (!draft || !token) return;
    setSaving(true);
    try {
      const res = await apiFetch(`/api/admin/email-templates/${encodeURIComponent(draft.slug)}`, {
        method: "PUT",
        body: JSON.stringify({
          subject: draft.subject,
          htmlBody: draft.htmlBody,
          enabled: draft.enabled,
          description: draft.description,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, data?.error));
        return;
      }
      notify.success("Template saved.");
      await load();
    } catch {
      notify.error("Save failed.");
    } finally {
      setSaving(false);
    }
  };

  const sendTest = async () => {
    if (!draft || !token) return;
    setTesting(true);
    try {
      const res = await apiFetch(`/api/admin/email-templates/${encodeURIComponent(draft.slug)}/test`, {
        method: "POST",
        body: JSON.stringify(testEmail.trim() ? { to: testEmail.trim() } : {}),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, data?.error));
        return;
      }
      const data = await res.json();
      notify.success(`Test email sent to ${data.to}.`);
    } catch {
      notify.error("Test send failed.");
    } finally {
      setTesting(false);
    }
  };

  if (!token) {
    return (
      <div className="p-8">
        <p className="text-slate-600">Sign in to manage email templates.</p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Action email templates</h1>
        <p className="text-sm text-slate-500 mt-1">
          Edit transactional emails sent on brand creation, signup, strategy generation, Studio posts, team invites, and competitor pulse checks.
        </p>
      </div>

      {loading ? (
        <p className="text-slate-500">Loading templates…</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6">
          <div className="space-y-2">
            {templates.map((t) => (
              <button
                key={t.slug}
                type="button"
                onClick={() => selectTemplate(t)}
                className={`w-full text-left rounded-lg border px-3 py-3 transition-colors ${
                  selectedSlug === t.slug
                    ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40"
                    : "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                }`}
              >
                <p className="font-medium text-sm text-slate-900 dark:text-slate-100">{t.name}</p>
                <p className="text-xs text-slate-500 mt-0.5">{t.slug}</p>
                <div className="flex gap-2 mt-2">
                  <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600">
                    {t.category}
                  </span>
                  {!t.enabled && (
                    <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                      Disabled
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>

          {draft && (
            <div className="space-y-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{draft.name}</h2>
                  <p className="text-sm text-slate-500">{draft.description}</p>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={draft.enabled}
                    onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
                  />
                  Enabled
                </label>
              </div>

              {(draft.variables?.length ?? 0) > 0 && (
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-2">Variables</p>
                  <div className="flex flex-wrap gap-1.5">
                    {draft.variables!.map((v) => (
                      <code key={v} className="text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-indigo-700 dark:text-indigo-300">
                        {`{{${v}}}`}
                      </code>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Subject</label>
                <input
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 px-3 py-2 text-sm bg-white dark:bg-slate-950"
                  value={draft.subject}
                  onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">HTML body</label>
                <textarea
                  className="w-full min-h-[220px] rounded-lg border border-slate-300 dark:border-slate-600 px-3 py-2 text-sm font-mono bg-white dark:bg-slate-950"
                  value={draft.htmlBody}
                  onChange={(e) => setDraft({ ...draft, htmlBody: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Preview</label>
                <div
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 overflow-auto max-h-80"
                  dangerouslySetInnerHTML={{ __html: previewHtml }}
                />
              </div>

              <div className="flex flex-wrap gap-3 items-end">
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-xs text-slate-500 mb-1">Test recipient (optional)</label>
                  <input
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 px-3 py-2 text-sm"
                    placeholder="Uses your account email if empty"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void sendTest()}
                  disabled={testing}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm hover:bg-slate-50 disabled:opacity-50"
                >
                  {testing ? "Sending…" : "Send test email"}
                </button>
                <button
                  type="button"
                  onClick={() => void save()}
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500 disabled:opacity-50"
                >
                  {saving ? "Saving…" : "Save template"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
