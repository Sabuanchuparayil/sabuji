"use client";

import { useEffect, useState, useCallback } from "react";
import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";
import Link from "next/link";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useAdminToken } from "../AdminTokenProvider";
import { messageFromApi } from "@/lib/errors";
import { notify } from "@/lib/notify";
import { useConfirm } from "@/hooks/use-confirm";

interface ApiConfig {
  id: string;
  provider: string;
  displayName: string;
  apiKey: string;
  model: string;
  isActive: boolean;
  priority: number;
  maxTokens: number;
  costPer1kIn: number;
  costPer1kOut: number;
  notes: string | null;
}

const AI_ACTIONS = [
  { id: "strategy", label: "Strategy generation", desc: "Marketing strategy, audience personas, ad plans, SEO roadmaps" },
  { id: "content", label: "Content generation", desc: "Captions, hashtags, posts, brand voice, ad copy, reports" },
  { id: "discovery", label: "Discovery / follow-ups", desc: "Brand onboarding questions & competitor suggestions" },
  { id: "trend_analysis", label: "Trend analysis", desc: "Social media trends, sentiment classification, hashtag analysis" },
  {
    id: "pulse_chat",
    label: "Pulse (marketing chatbot)",
    desc: `Post-confirm Q&A on ${CANONICAL_SITE_ORIGIN} — same fallback idea as Content`,
  },
  { id: "intelligence", label: "Intelligence / market analysis", desc: "AI-powered market analysis, SWOT, industry insights" },
  { id: "image_generation", label: "Image generation", desc: "Meta Muse Image 2 and fal.ai (FLUX, Ideogram)" },
  { id: "video_generation", label: "Video generation", desc: "fal.ai (LTX-2.3, Wan 2.6) and Meta Muse Video 2" },
] as const;

const MEDIA_ACTION_PROVIDERS: Partial<Record<(typeof AI_ACTIONS)[number]["id"], Set<string>>> = {
  image_generation: new Set(["meta", "fal"]),
  video_generation: new Set(["fal", "meta"]),
};

function configsForAction(actionId: string, all: ApiConfig[]): ApiConfig[] {
  const allowed = MEDIA_ACTION_PROVIDERS[actionId as keyof typeof MEDIA_ACTION_PROVIDERS];
  if (!allowed) return all.filter((c) => c.isActive);
  return all.filter((c) => c.isActive && allowed.has(c.provider.toLowerCase()));
}

type AiAssignments = Record<string, { configId: string; provider: string; displayName: string; model: string; isActive: boolean }[]>;

type ApiTestResult = { id: string; provider: string; displayName: string; model: string; status: "ok" | "error"; message?: string };

interface IntegrationStatus {
  platform: {
    resend?: { configured: boolean; label: string };
    brevo: { configured: boolean; label: string };
    plunk?: { configured: boolean; label: string };
    stripe: { configured: boolean; label: string };
    encryption: { configured: boolean; label: string };
    /** Present after platform-service exposes GET /admin/integrations with googleSignIn */
    googleSignIn?: { configured: boolean; label: string };
    facebookSignIn?: { configured: boolean; label: string };
    metaApi?: { configured: boolean; label: string };
    whatsappWebhook?: { configured: boolean; label: string };
  };
  services: Record<string, { url: string; healthy: boolean }>;
  clientsIntegrations: {
    webSearch: { configured: boolean; keys: { serper: boolean } };
    newsApi: { configured: boolean };
    youtubeDataApi: { configured: boolean };
    ai: { claude: boolean; openai: boolean; google: boolean };
  } | null;
}

type IntTestResult = { name: string; status: "ok" | "error" | "not_configured"; message?: string };

interface PlatformSettingRow {
  key: string;
  label: string;
  category: string;
  source: "database" | "environment" | "not_set";
  maskedValue: string;
  updatedAt: string | null;
}

function AiActionAssignments({
  configs,
  assignments,
  onSave,
  apiFetch,
}: {
  configs: ApiConfig[];
  assignments: AiAssignments;
  onSave: () => void;
  apiFetch: (url: string, opts?: RequestInit) => Promise<Response>;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const handleEdit = (action: string) => {
    setEditing(action);
    const chain = assignments?.[action] ?? [];
    setSelected(chain.map((c) => c.configId));
  };

  const handleSave = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      const res = await apiFetch("/api/admin/ai-actions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: editing, configIds: selected }),
      });
      if (res.ok) {
        setEditing(null);
        onSave();
        notify.success("AI provider chain saved");
      } else {
        const err = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, typeof err.error === "string" ? err.error : null));
      }
    } finally {
      setSaving(false);
    }
  };

  const syncPulseFromContent = async () => {
    const content = assignments.content ?? [];
    const configIds = content.map((c) => c.configId);
    if (configIds.length === 0) {
      notify.error("Configure the Content chain first, or add providers manually for Pulse.");
      return;
    }
    try {
      const res = await apiFetch("/api/admin/ai-actions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "pulse_chat", configIds }),
      });
      if (res.ok) {
        notify.success("Pulse chat now uses the same provider order as Content");
        onSave();
      } else {
        const err = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, typeof err.error === "string" ? err.error : null));
      }
    } catch {
      notify.error("Request failed");
    }
  };

  const toggleConfig = (id: string) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const moveUp = (idx: number) => {
    if (idx <= 0) return;
    setSelected((prev) => {
      const next = [...prev];
      [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
      return next;
    });
  };

  const moveDown = (idx: number) => {
    if (idx >= selected.length - 1) return;
    setSelected((prev) => {
      const next = [...prev];
      [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
      return next;
    });
  };

  return (
    <div className="bg-white dark:bg-slate-900/95 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
      {AI_ACTIONS.map((action) => {
        const chain = assignments[action.id] ?? [];
        const isEditing = editing === action.id;

        return (
          <div
            key={action.id}
            className="border-b border-slate-100 dark:border-slate-800 last:border-b-0 px-5 py-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-medium text-slate-900 dark:text-slate-100">{action.label}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{action.desc}</p>
              </div>
              <div className="flex items-center gap-2">
                {!isEditing ? (
                  <>
                    <div className="flex flex-wrap gap-1.5">
                      {chain.length === 0 ? (
                        <span className="text-xs text-slate-400 dark:text-slate-500">Env fallback</span>
                      ) : (
                        chain.map((c, i) => (
                          <span
                            key={c.configId}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs"
                          >
                            {i === 0 ? "1" : String(i + 1)}. {c.displayName}
                          </span>
                        ))
                      )}
                    </div>
                    <button
                      onClick={() => handleEdit(action.id)}
                      className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      Edit
                    </button>
                    {action.id === "pulse_chat" && (
                      <button
                        type="button"
                        onClick={() => void syncPulseFromContent()}
                        className="text-xs text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 underline decoration-dotted"
                        title="Copy the same Gemini / Groq (or any) order as Content"
                      >
                        Sync with Content
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    onClick={() => {
                      setEditing(null);
                      setSelected([]);
                    }}
                    className="text-xs text-slate-500 dark:text-slate-400 hover:underline"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>

            {isEditing && (
              <div className="mt-4 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-100 dark:border-slate-700">
                <p className="text-xs text-slate-600 dark:text-slate-300 mb-2">
                  Add providers in order (first = primary, then fallbacks). Only active providers shown.
                </p>
                <div className="flex flex-wrap gap-2 mb-3">
                  {configsForAction(action.id, configs).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleConfig(c.id)}
                      className={`px-2.5 py-1 rounded text-xs font-medium ${
                        selected.includes(c.id)
                          ? "bg-indigo-100 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-200"
                          : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-600"
                      }`}
                    >
                      {c.displayName}
                    </button>
                  ))}
                </div>
                {selected.length > 0 && (
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs text-slate-500 dark:text-slate-400">Order:</span>
                    {selected.map((id, i) => {
                      const c = configs.find((x) => x.id === id);
                      if (!c) return null;
                      return (
                        <div
                          key={id}
                          className="flex items-center gap-1 px-2 py-1 bg-white dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-600"
                        >
                          <button
                            type="button"
                            onClick={() => moveUp(i)}
                            className="text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 disabled:opacity-30"
                            disabled={i === 0}
                          >
                            ↑
                          </button>
                          <span className="text-xs dark:text-slate-200">
                            {i + 1}. {c.displayName}
                          </span>
                          <button
                            type="button"
                            onClick={() => moveDown(i)}
                            className="text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 disabled:opacity-30"
                            disabled={i === selected.length - 1}
                          >
                            ↓
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="mt-3 px-3 py-1.5 bg-indigo-600 text-white rounded text-xs hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

const PROVIDER_PRESETS: Record<string, { displayName: string; models: string[]; defaultModel: string }> = {
  anthropic: {
    displayName: "Anthropic (Claude)",
    models: ["claude-sonnet-4-6", "claude-3-5-haiku-latest"],
    defaultModel: "claude-sonnet-4-6",
  },
  openai: {
    displayName: "OpenAI (GPT)",
    models: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo"],
    defaultModel: "gpt-4o-mini",
  },
  google: {
    displayName: "Google (Gemini)",
    models: ["gemini-2.5-flash", "gemini-2.5-pro"],
    defaultModel: "gemini-2.5-flash",
  },
  groq: {
    displayName: "Groq",
    models: ["llama-3.3-70b-versatile", "mixtral-8x7b-32768", "llama-3.1-8b-instant"],
    defaultModel: "llama-3.3-70b-versatile",
  },
  deepseek: {
    displayName: "DeepSeek",
    models: ["deepseek-chat", "deepseek-reasoner"],
    defaultModel: "deepseek-chat",
  },
  fal: {
    displayName: "fal.ai (media)",
    models: [
      "fal-ai/flux-2/dev",
      "fal-ai/ideogram/v3",
      "fal-ai/ltx-video/ltx-2-3/text-to-video/fast",
      "fal-ai/wan/v2.6/text-to-video/flash",
    ],
    defaultModel: "fal-ai/flux-2/dev",
  },
  meta: {
    displayName: "Meta Muse",
    models: ["muse-image-2.0", "muse-video-2.0", "muse-ember-1.1", "muse-spark-1.3", "muse-wonder-1.0"],
    defaultModel: "muse-image-2.0",
  },
};

const EMPTY_AI_ASSIGNMENTS: AiAssignments = {
  strategy: [],
  content: [],
  discovery: [],
  trend_analysis: [],
  pulse_chat: [],
  intelligence: [],
  image_generation: [],
  video_generation: [],
};

function PulseChatbotAgentsPanel({
  apiFetch,
}: {
  apiFetch: (url: string, opts?: RequestInit) => Promise<Response>;
}) {
  const [names, setNames] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/api/admin/pulse-chatbot");
      if (res.ok) {
        const data = (await res.json()) as { agentNames?: string[] };
        if (Array.isArray(data.agentNames) && data.agentNames.length > 0) {
          setNames(data.agentNames);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  const add = () => {
    const t = draft.trim();
    if (!t) return;
    setNames((n) => [...n, t]);
    setDraft("");
  };

  const save = async () => {
    if (names.length === 0) {
      notify.error("Add at least one name.");
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch("/api/admin/pulse-chatbot", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentNames: names }),
      });
      if (res.ok) {
        notify.success("Agent names saved");
      } else {
        const err = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, typeof err.error === "string" ? err.error : null));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900/95 rounded-xl border border-slate-200 dark:border-slate-700 p-5 mt-8">
      <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-1">Pulse chatbot — agent names</h2>
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
        Random names shown when a visitor opens the free Pulse chat. Provider keys and fallbacks use the &quot;Pulse (marketing chatbot)&quot; row above.
      </p>
      {loading ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading…</p>
      ) : (
        <>
          <ul className="space-y-2 mb-4">
            {names.map((n, i) => (
              <li key={`${i}-${n}`} className="flex items-center gap-2">
                <span className="text-sm text-slate-800 dark:text-slate-100 flex-1">{n}</span>
                <button
                  type="button"
                  className="text-xs text-red-600 dark:text-red-400 hover:underline"
                  onClick={() => setNames((prev) => prev.filter((_, j) => j !== i))}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2 mb-4">
            <input
              className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-1.5 text-sm flex-1 min-w-[160px] bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 outline-none"
              placeholder="Add name"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  add();
                }
              }}
            />
            <button type="button" className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg text-sm hover:bg-slate-200 dark:hover:bg-slate-700" onClick={add}>
              Add
            </button>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void save()}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save names"}
          </button>
        </>
      )}
    </div>
  );
}

export default function ApiSettingsPage() {
  const { requestConfirm, dialog } = useConfirm();
  const token = useAdminToken();
  const [configs, setConfigs] = useState<ApiConfig[]>([]);
  const [aiAssignments, setAiAssignments] = useState<AiAssignments>(EMPTY_AI_ASSIGNMENTS);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const apiFetch = useCallback(
    (url: string, opts?: RequestInit) => {
      const headers: Record<string, string> = {
        Authorization: `Bearer ${token}`,
        ...(opts?.headers as Record<string, string> | undefined),
      };
      return fetch(url, { ...opts, headers, credentials: "include" });
    },
    [token]
  );

  const [form, setForm] = useState({
    provider: "anthropic",
    displayName: "Anthropic (Claude)",
    apiKey: "",
    model: "claude-sonnet-4-6",
    maxTokens: 4000,
    costPer1kIn: 0.003,
    costPer1kOut: 0.015,
    notes: "",
    priority: 0,
    isActive: true,
  });

  const [testResults, setTestResults] = useState<ApiTestResult[] | null>(null);
  const [testLoading, setTestLoading] = useState(false);

  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);
  const [intLoading, setIntLoading] = useState(true);
  const [intTestResults, setIntTestResults] = useState<IntTestResult[]>([]);
  const [intTesting, setIntTesting] = useState<Set<string>>(new Set());

  const [platformSettings, setPlatformSettings] = useState<PlatformSettingRow[]>([]);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [settingSaving, setSettingSaving] = useState(false);

  const fetchSettings = useCallback(async () => {
    try {
      const res = await apiFetch("/api/admin/settings");
      if (res.ok) {
        const data = await res.json();
        setPlatformSettings(data.settings ?? []);
      }
    } catch { /* network */ }
  }, [apiFetch]);

  const saveSetting = async (key: string) => {
    if (!editValue.trim()) return;
    setSettingSaving(true);
    try {
      const res = await apiFetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, value: editValue.trim() }),
      });
      if (res.ok) {
        setEditingKey(null);
        setEditValue("");
        fetchSettings();
        fetchIntegrations();
        notify.success("Setting saved");
      } else {
        const err = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, typeof err.error === "string" ? err.error : null));
      }
    } catch {
      notify.error("Network error while saving");
    }
    setSettingSaving(false);
  };

  const deleteSetting = async (key: string) => {
    const ok = await requestConfirm({
      title: "Remove platform setting",
      description:
        "Remove this key from the database? The system will fall back to the environment variable if set.",
      confirmLabel: "Remove",
      confirmVariant: "destructive",
    });
    if (!ok) return;
    try {
      const res = await apiFetch(`/api/admin/settings/${key}`, { method: "DELETE" });
      if (res.ok) {
        fetchSettings();
        fetchIntegrations();
        notify.success("Setting removed");
      } else {
        const err = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, typeof err.error === "string" ? err.error : null));
      }
    } catch {
      notify.error("Network error while removing");
    }
  };

  const fetchIntegrations = useCallback(async () => {
    setIntLoading(true);
    try {
      const res = await apiFetch("/api/admin/integrations");
      if (res.ok) setIntegrations(await res.json());
    } catch { /* network error */ }
    setIntLoading(false);
  }, [apiFetch]);

  const testIntegration = async (integration: string) => {
    setIntTesting((prev) => new Set(prev).add(integration));
    try {
      const res = await apiFetch("/api/admin/integrations/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ integration }),
      });
      if (res.ok) {
        const data = await res.json();
        setIntTestResults((prev) => {
          const filtered = prev.filter((r) => !data.results.some((nr: IntTestResult) => nr.name === r.name));
          return [...filtered, ...(data.results ?? [])];
        });
      }
    } catch { /* network error */ }
    setIntTesting((prev) => { const next = new Set(prev); next.delete(integration); return next; });
  };

  const fetchConfigs = async () => {
    try {
      const res = await apiFetch("/api/admin/api-settings");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setConfigs(data);
          setAiAssignments(EMPTY_AI_ASSIGNMENTS);
        } else {
          setConfigs(data.configs ?? []);
          setAiAssignments(data.aiAssignments ?? EMPTY_AI_ASSIGNMENTS);
        }
      }
    } catch {
      /* network error — keep existing state */
    } finally {
      setLoading(false);
    }
  };

  const testApiConnections = async (id?: string) => {
    setTestLoading(true);
    setTestResults(null);
    try {
      const res = await apiFetch("/api/admin/api-settings/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(id != null ? { id } : {}),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.results)) {
        setTestResults(data.results);
      } else {
        setTestResults([{ id: "", provider: "", displayName: "", model: "", status: "error", message: data?.error || "Test request failed" }]);
      }
    } catch {
      setTestResults([{ id: "", provider: "", displayName: "", model: "", status: "error", message: "Request failed" }]);
    } finally {
      setTestLoading(false);
    }
  };

  useEffect(() => {
    fetchConfigs();
    fetchIntegrations();
    fetchSettings();
  }, []);

  const resetForm = () => {
    setForm({
      provider: "anthropic",
      displayName: "Anthropic (Claude)",
      apiKey: "",
      model: "claude-sonnet-4-6",
      maxTokens: 4000,
      costPer1kIn: 0.003,
      costPer1kOut: 0.015,
      notes: "",
      priority: 0,
      isActive: true,
    });
    setEditId(null);
    setShowAdd(false);
    setError("");
  };

  const handleProviderChange = (provider: string) => {
    const preset = PROVIDER_PRESETS[provider];
    if (preset) {
      setForm((f) => ({
        ...f,
        provider,
        displayName: preset.displayName,
        model: preset.defaultModel,
      }));
    } else {
      setForm((f) => ({ ...f, provider }));
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setError("");
    try {
      const method = editId ? "PATCH" : "POST";
      const body = editId ? { id: editId, ...form } : form;
      const res = await apiFetch("/api/admin/api-settings", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(messageFromApi(res.status, data?.error));
        return;
      }
      resetForm();
      fetchConfigs();
    } catch {
      setError("Request failed");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await requestConfirm({
      title: "Delete API configuration",
      description: "Delete this API provider configuration?",
      confirmLabel: "Delete",
      confirmVariant: "destructive",
    });
    if (!ok) return;
    try {
      const res = await apiFetch(`/api/admin/api-settings?id=${id}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        notify.error(typeof d?.error === "string" ? d.error : "Failed to delete configuration");
        return;
      }
      fetchConfigs();
    } catch {
      notify.error("Network error deleting configuration");
    }
  };

  const startEdit = (c: ApiConfig) => {
    setEditId(c.id);
    setForm({
      provider: c.provider,
      displayName: c.displayName,
      apiKey: "",
      model: c.model,
      maxTokens: c.maxTokens,
      costPer1kIn: c.costPer1kIn,
      costPer1kOut: c.costPer1kOut,
      notes: c.notes || "",
      priority: c.priority,
      isActive: c.isActive,
    });
    setShowAdd(true);
    setError("");
  };

  const handleToggleActive = async (c: ApiConfig) => {
    await apiFetch("/api/admin/api-settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: c.id, isActive: !c.isActive }),
    });
    fetchConfigs();
  };

  if (loading) {
    return (
      <>
        {dialog}
        <div className="flex items-center justify-center h-64">
          <div className="text-slate-500 dark:text-slate-400">Loading API settings...</div>
        </div>
      </>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">API &amp; Platform Settings</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Manage integrations, AI providers, branding, and platform configuration.{" "}
            <Link href="/admin/rate-limits" className="text-indigo-600 dark:text-indigo-400 hover:underline">
              Rate limits
            </Link>{" "}
            are configured on a separate page (same underlying platform settings keys).
          </p>
        </div>
        <button
          onClick={() => { resetForm(); setShowAdd(true); }}
          className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-sm font-medium"
        >
          Add provider
        </button>
      </div>

      <div className="mb-6 rounded-xl border border-indigo-200/80 dark:border-indigo-800/60 bg-indigo-50/90 dark:bg-indigo-950/40 px-4 py-3 text-sm text-slate-800 dark:text-slate-200">
        <p className="font-semibold text-slate-900 dark:text-slate-100">LLM keys &amp; AI Action Assignments</p>
        <p className="mt-1.5 text-slate-600 dark:text-slate-300 leading-relaxed">
          <strong>1.</strong> In <strong>LLM providers &amp; task routing</strong> (section below), click <em>Add provider</em> and save a key, or set <code className="text-xs font-mono bg-white/60 dark:bg-slate-800/80 px-1 py-0.5 rounded">CLAUDE_API_KEY</code> on <code className="text-xs font-mono">clients-service</code> (Railway CLI or <code className="text-xs font-mono">./scripts/railway-set-api-keys.sh</code>).{" "}
          <strong>2.</strong> In the same section, open <strong>AI Action Assignments</strong> and map each task (content, discovery, strategy, etc.) to a provider. Without both steps, product features can return 503. Quick CLI:{" "}
          <code className="text-xs font-mono">railway variable set -s clients-service &quot;CLAUDE_API_KEY=sk-ant-...&quot;</code>
        </p>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          <a className="text-indigo-600 dark:text-indigo-400 hover:underline" href="#platform-integrations">Platform integrations (email, Meta, etc.)</a>
          {" · "}
          <a className="text-indigo-600 dark:text-indigo-400 hover:underline" href="#branding-settings">Branding &amp; storage</a>
        </p>
      </div>

      {/* LLM providers, tests, and per-task AI routing (anchor #ai-llm-section) */}
      <div id="ai-llm-section" className="scroll-mt-6 space-y-6">
      <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">LLM providers &amp; task routing</h2>
      <p className="text-sm text-slate-500 dark:text-slate-400 -mt-4">
        Configure keys below, then use <strong>AI Action Assignments</strong> to pick which model handles Content vs Discovery, etc.
      </p>
      {/* AI Provider Connection Test */}
      <div className="mb-6 bg-white dark:bg-slate-900/95 rounded-xl border border-slate-200 dark:border-slate-700 p-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">AI Provider Status</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Test each configured AI provider connection</p>
          </div>
        <button
          type="button"
          onClick={() => testApiConnections()}
          disabled={testLoading || configs.length === 0}
          className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg text-sm font-medium hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
            {testLoading ? "Testing..." : "Test all providers"}
        </button>
        </div>
        {testResults != null && (
          <div className="space-y-2">
            {testResults.map((r) => (
              <div key={r.id || r.displayName} className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm ${r.status === "ok" ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300" : "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300"}`}>
                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${r.status === "ok" ? "bg-emerald-500" : "bg-red-500"}`} />
                <span className="font-medium">{r.displayName || r.provider || "\u2014"}</span>
                <span className="text-xs">{r.status === "ok" ? "Connection OK" : r.message ?? "Error"}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Provider cards */}

      <div className="space-y-3 mb-8">
        {configs.length === 0 ? (
          <div className="bg-white dark:bg-slate-900/95 rounded-xl border border-slate-200 dark:border-slate-700 p-8 text-center">
            <p className="text-slate-500 dark:text-slate-400 mb-2">No API providers configured yet.</p>
            <p className="text-sm text-slate-400 dark:text-slate-500">
              The application falls back to <code className="bg-slate-100 dark:bg-slate-800 px-1 rounded text-slate-800 dark:text-slate-200">CLAUDE_API_KEY</code> and <code className="bg-slate-100 dark:bg-slate-800 px-1 rounded text-slate-800 dark:text-slate-200">AI_MODEL</code> env vars if no providers are configured here.
            </p>
          </div>
        ) : (
          configs.map((c) => {
            const tr = testResults?.find((r) => r.id === c.id);
            const dotColor = tr
              ? tr.status === "ok" ? "bg-emerald-500" : "bg-red-500"
              : c.isActive ? "bg-emerald-500" : "bg-slate-300";
            return (
            <div
              key={c.id}
              className={`bg-white dark:bg-slate-900/95 rounded-xl border ${
                c.isActive ? "border-slate-200 dark:border-slate-700" : "border-slate-200 dark:border-slate-700 opacity-60"
              } p-4`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotColor}`} />
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-100">{c.displayName}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {c.provider} / {c.model} · Priority {c.priority} · Max {c.maxTokens} tokens
                    </p>
                    <p className="text-xs text-slate-400 dark:text-slate-500">
                      Key: {c.apiKey} · Cost: ${c.costPer1kIn}/1K in, ${c.costPer1kOut}/1K out
                    </p>
                    {c.notes && <p className="text-xs text-slate-400 mt-1">{c.notes}</p>}
                      {tr && (
                        <p className={`text-xs mt-1 font-medium ${tr.status === "ok" ? "text-emerald-600" : "text-red-600"}`}>
                          {tr.status === "ok" ? "Connection verified" : tr.message || "Connection failed"}
                        </p>
                      )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => testApiConnections(c.id)}
                    disabled={testLoading}
                    className="px-2 py-1 rounded text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50"
                  >
                    Test
                  </button>
                  <button
                    onClick={() => handleToggleActive(c)}
                    className={`px-2 py-1 rounded text-xs ${
                      c.isActive
                        ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                    }`}
                  >
                    {c.isActive ? "Active" : "Inactive"}
                  </button>
                  <button
                    onClick={() => startEdit(c)}
                    className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(c.id)}
                    className="text-xs text-red-600 dark:text-red-400 hover:underline"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
            );
          })
        )}
      </div>

      {/* Add / Edit form */}
      {showAdd && (
        <div className="bg-white dark:bg-slate-900/95 rounded-xl border border-slate-200 dark:border-slate-700 p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            {editId ? "Edit provider" : "Add provider"}
          </h2>
          {error && (
            <div className="mb-4 p-3 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 rounded text-sm border border-red-100 dark:border-red-900/50">{error}</div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Provider</label>
              <select
                value={form.provider}
                onChange={(e) => handleProviderChange(e.target.value)}
                disabled={!!editId}
                className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 dark:text-slate-100 disabled:bg-slate-100 dark:disabled:bg-slate-800/60 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 outline-none"
              >
                {Object.entries(PROVIDER_PRESETS).map(([key, p]) => (
                  <option key={key} value={key}>
                    {p.displayName}
                  </option>
                ))}
                <option value="custom">Custom</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Display name</label>
              <input
                type="text"
                value={form.displayName}
                onChange={(e) => setForm((f) => ({ ...f, displayName: e.target.value }))}
                className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">API Key</label>
              <PasswordInput
                value={form.apiKey}
                onChange={(e) => setForm((f) => ({ ...f, apiKey: e.target.value }))}
                placeholder={editId ? "Leave blank to keep current" : "sk-..."}
                className="border-slate-300 dark:border-slate-600 text-sm font-mono dark:bg-slate-800 dark:text-slate-100 focus:ring-indigo-500 dark:focus:ring-indigo-400"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Model</label>
              {PROVIDER_PRESETS[form.provider] ? (
                <select
                  value={form.model}
                  onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
                  className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 outline-none"
                >
                  {PROVIDER_PRESETS[form.provider].models.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={form.model}
                  onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
                  className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 outline-none"
                />
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Max tokens</label>
              <input
                type="number"
                value={form.maxTokens}
                onChange={(e) => setForm((f) => ({ ...f, maxTokens: parseInt(e.target.value) || 4000 }))}
                className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Priority (lower = used first)</label>
              <input
                type="number"
                value={form.priority}
                onChange={(e) => setForm((f) => ({ ...f, priority: parseInt(e.target.value) || 0 }))}
                className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Cost per 1K input tokens ($)</label>
              <input
                type="number"
                step="0.001"
                value={form.costPer1kIn}
                onChange={(e) => setForm((f) => ({ ...f, costPer1kIn: parseFloat(e.target.value) || 0 }))}
                className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Cost per 1K output tokens ($)</label>
              <input
                type="number"
                step="0.001"
                value={form.costPer1kOut}
                onChange={(e) => setForm((f) => ({ ...f, costPer1kOut: parseFloat(e.target.value) || 0 }))}
                className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Notes</label>
              <textarea
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                rows={2}
                className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 outline-none"
                placeholder="Optional notes (e.g. use for content only, budget limit)"
              />
            </div>
            <div className="md:col-span-2">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                  className="rounded"
                />
                <span className="text-sm text-slate-700 dark:text-slate-300">Active</span>
              </label>
            </div>
          </div>
          <div className="flex gap-3 mt-6">
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 disabled:opacity-50 text-sm"
            >
              {saving ? "Saving..." : editId ? "Update" : "Create"}
            </button>
            <button
              onClick={resetForm}
              className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 text-sm"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* AI Action Assignments — Platform admin only */}
      <div id="ai-action-assignments" className="mt-10 mb-8 scroll-mt-6">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2">AI Action Assignments</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
          Assign which API provider is used for each AI action. Set fallback order — if the primary fails, the next is tried. For the marketing Pulse chatbot, use{" "}
          <strong>Pulse (marketing chatbot)</strong> or click <strong>Sync with Content</strong> to match your Content chain (e.g. Gemini Flash first, Groq second — as on Railway).
        </p>
        <AiActionAssignments
          configs={configs.filter((c) => c.isActive)}
          assignments={aiAssignments}
          onSave={fetchConfigs}
          apiFetch={apiFetch}
        />
        <PulseChatbotAgentsPanel apiFetch={apiFetch} />
      </div>
      </div>

      {/* Platform Integrations Dashboard */}
      <div id="platform-integrations" className="mb-8 scroll-mt-6 bg-white dark:bg-slate-900/95 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Platform Integrations</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Live status of all APIs and services powering the platform</p>
        </div>
        {intLoading ? (
          <div className="p-8 text-center text-sm text-slate-400 dark:text-slate-500">Loading integration status...</div>
        ) : integrations ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            <div className="px-5 py-4">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-3">Backend Services</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {Object.entries(integrations.services).map(([name, svc]) => (
                  <div key={name} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${svc.healthy ? "bg-emerald-500" : svc.url ? "bg-red-400" : "bg-amber-400"}`} />
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-200 capitalize">{name}</span>
                    <span className={`text-[10px] ml-auto ${svc.healthy ? "text-emerald-600" : svc.url ? "text-red-500" : "text-amber-500"}`}>
                      {svc.healthy ? "Healthy" : svc.url ? "Unreachable" : "Not deployed"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            {/* Editable Integration Keys */}
            {([
              {
                title: "Social Listening (mentions)",
                keys: [
                  { settingKey: "TWITTER_BEARER_TOKEN", testKey: "", icon: "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" },
                ],
              },
              {
                title: "Pulse Footprint APIs",
                keys: [
                  { settingKey: "SERPER_API_KEY", testKey: "serper", icon: "M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" },
                  { settingKey: "NEWS_API_KEY", testKey: "news_api", icon: "M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" },
                  { settingKey: "YOUTUBE_DATA_API_KEY", testKey: "youtube_data", icon: "M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" },
                ],
              },
              {
                title: "Platform Services",
                keys: [
                  { settingKey: "RESEND_API_KEY", testKey: "resend", icon: "M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" },
                  { settingKey: "BREVO_API_KEY", testKey: "brevo", icon: "M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" },
                  { settingKey: "PLUNK_API_KEY", testKey: "plunk", icon: "M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" },
                  { settingKey: "PLUNK_API_BASE_URL", testKey: "", icon: "M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" },
                  { settingKey: "EMAIL_FROM", testKey: "", icon: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" },
                  { settingKey: "STRIPE_SECRET_KEY", testKey: "stripe", icon: "M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" },
                  { settingKey: "STRIPE_PUBLISHABLE_KEY", testKey: "", icon: "M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" },
                  { settingKey: "STRIPE_WEBHOOK_SECRET", testKey: "", icon: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" },
                  { settingKey: "UNSPLASH_ACCESS_KEY", testKey: "", icon: "M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" },
                ],
              },
              {
                title: "User sign-in (Google OAuth)",
                keys: [
                  { settingKey: "GOOGLE_CLIENT_ID", testKey: "", icon: "M12 11c0 .9-.4 1.7-1 2.3V15a1 1 0 01-2 0v-1.1A4 4 0 1112 11z M12 2a1 1 0 011 1v1.1A7 7 0 1013 9h-2a5 5 0 11-1-3.9V3a1 1 0 011-1z" },
                  { settingKey: "GOOGLE_CLIENT_SECRET", testKey: "", icon: "M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" },
                  { settingKey: "GOOGLE_OAUTH_SCOPES", testKey: "", icon: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" },
                ],
              },
              {
                title: "Meta / Facebook / Instagram / WhatsApp / Threads",
                keys: [
                  { settingKey: "META_APP_ID", testKey: "", icon: "M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" },
                  { settingKey: "META_APP_SECRET", testKey: "", icon: "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" },
                  { settingKey: "META_WEBHOOK_VERIFY_TOKEN", testKey: "", icon: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" },
                  { settingKey: "WHATSAPP_WEBHOOK_VERIFY_TOKEN", testKey: "", icon: "M3 5h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49A1.003 1.003 0 0020 4H5.21l-.94-2H1v2h2zm5 16c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm10 0c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2z" },
                  { settingKey: "FACEBOOK_APP_ID", testKey: "", icon: "M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" },
                  { settingKey: "FACEBOOK_APP_SECRET", testKey: "", icon: "M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" },
                  { settingKey: "FACEBOOK_LOGIN_SCOPES", testKey: "", icon: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" },
                  { settingKey: "FACEBOOK_GRAPH_VERSION", testKey: "", icon: "M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" },
                  { settingKey: "THREADS_APP_ID", testKey: "", icon: "M12 2a10 10 0 100 20 10 10 0 000-20zm0 2a8 8 0 110 16 8 8 0 010-16z" },
                  { settingKey: "THREADS_APP_SECRET", testKey: "", icon: "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" },
                  { settingKey: "META_AD_LIBRARY_TOKEN", testKey: "", icon: "M7 4V2a1 1 0 011-1h8a1 1 0 011 1v2m4 0H3m16 0v12a2 2 0 01-2 2H5a2 2 0 01-2-2V4" },
                ],
              },
              {
                title: "Twitter / X (publishing & OAuth)",
                keys: [
                  { settingKey: "TWITTER_CLIENT_ID", testKey: "", icon: "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" },
                  { settingKey: "TWITTER_CLIENT_SECRET", testKey: "", icon: "M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" },
                ],
              },
              {
                title: "LinkedIn (publishing & OAuth)",
                keys: [
                  { settingKey: "LINKEDIN_CLIENT_ID", testKey: "", icon: "M16 8a6 6 0 016 6v7h-4v-7a2 2 0 00-2-2 2 2 0 00-2 2v7h-4v-7a6 6 0 016-6zM2 9h4v12H2zM4 6a2 2 0 100-4 2 2 0 000 4z" },
                  { settingKey: "LINKEDIN_CLIENT_SECRET", testKey: "", icon: "M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" },
                ],
              },
              {
                title: "AI Provider Keys (fallback / env-level)",
                keys: [
                  { settingKey: "CLAUDE_API_KEY", testKey: "", icon: "M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15.3M14.25 3.104c.251.023.501.05.75.082M19.8 15.3l-1.57.393A9.065 9.065 0 0112 15a9.065 9.065 0 00-6.23.693L5 14.5m14.8.8l1.402 1.402c1.232 1.232.65 3.318-1.067 3.611A48.309 48.309 0 0112 21c-2.773 0-5.491-.235-8.135-.687-1.718-.293-2.3-2.379-1.067-3.61L5 14.5" },
                  { settingKey: "OPENAI_API_KEY", testKey: "", icon: "M12 18v-5.25m0 0a6.01 6.01 0 001.5-.189m-1.5.189a6.01 6.01 0 01-1.5-.189m3.75 7.478a12.06 12.06 0 01-4.5 0m3.75 2.383a14.406 14.406 0 01-3 0M14.25 18v-.192c0-.983.658-1.823 1.508-2.316a7.5 7.5 0 10-7.517 0c.85.493 1.509 1.333 1.509 2.316V18" },
                  { settingKey: "GOOGLE_AI_KEY", testKey: "", icon: "M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.455 2.456L21.75 6l-1.036.259a3.375 3.375 0 00-2.455 2.456z" },
                  { settingKey: "AI_MODEL", testKey: "", icon: "M10.5 6h9.75M10.5 6a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-9.75 0h9.75" },
                ],
              },
              {
                title: "AI media (image & video)",
                keys: [
                  { settingKey: "FAL_KEY", testKey: "", icon: "M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z" },
                  { settingKey: "META_API_KEY", testKey: "", icon: "M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" },
                  { settingKey: "FAL_IMAGE_MODEL", testKey: "", icon: "M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M3.75 21h16.5A2.25 2.25 0 0022.5 18.75V5.25A2.25 2.25 0 0020.25 3H3.75A2.25 2.25 0 001.5 5.25v13.5A2.25 2.25 0 003.75 21z" },
                  { settingKey: "FAL_VIDEO_MODEL", testKey: "", icon: "M10.5 6h9.75M10.5 6a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-9.75 0h9.75" },
                  { settingKey: "MUSE_IMAGE_MODEL", testKey: "", icon: "M10.5 6h9.75M10.5 6a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-9.75 0h9.75" },
                  { settingKey: "MUSE_VIDEO_MODEL", testKey: "", icon: "M10.5 6h9.75M10.5 6a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-9.75 0h9.75" },
                ],
              },
              {
                title: "SEO & competitor intelligence",
                keys: [
                  { settingKey: "GOOGLE_PSI_API_KEY", testKey: "", icon: "M13 10V3L4 14h7v7l9-11h-7z" },
                  { settingKey: "DATAFORSEO_LOGIN", testKey: "", icon: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" },
                  { settingKey: "DATAFORSEO_PASSWORD", testKey: "", icon: "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" },
                ],
              },
            ] as const).map((section) => (
              <div key={section.title} className="px-5 py-4">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-3">{section.title}</p>
                <div className="space-y-2">
                  {section.keys.map((item) => {
                    const setting = platformSettings.find((s) => s.key === item.settingKey);
                    const isEditing = editingKey === item.settingKey;
                    const configured = setting ? setting.source !== "not_set" : false;
                    const testResult = item.testKey ? intTestResults.find((r) => r.name.toLowerCase().includes(item.testKey.replace(/_/g, " ").split(" ")[0])) : undefined;

                    return (
                      <div key={item.settingKey} className="rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-700 overflow-hidden">
                        <div className="flex items-center gap-3 px-4 py-3">
                          <svg className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d={item.icon} /></svg>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{setting?.label || item.settingKey}</p>
                            <p className={`text-[10px] ${configured ? "text-emerald-600" : "text-amber-600"}`}>
                              {configured
                                ? `${setting?.maskedValue || "Set"} · via ${setting?.source === "database" ? "admin panel" : "environment variable"}`
                                : "Not configured"}
                              {testResult && <span className={`ml-2 ${testResult.status === "ok" ? "text-emerald-600" : "text-red-500"}`}>{testResult.status === "ok" ? " — OK" : ` — ${testResult.message || "Failed"}`}</span>}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {configured && item.testKey && (
                              <button onClick={() => testIntegration(item.testKey)} disabled={intTesting.has(item.testKey)} className="px-2 py-1 text-[10px] font-medium rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 transition">
                                {intTesting.has(item.testKey) ? "Testing..." : "Test"}
                              </button>
                            )}
                            <button
                              onClick={() => { if (isEditing) { setEditingKey(null); setEditValue(""); } else { setEditingKey(item.settingKey); setEditValue(""); } }}
                              className="px-2 py-1 text-[10px] font-medium rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition"
                            >
                              {isEditing ? "Cancel" : configured ? "Update" : "Set key"}
                            </button>
                            {configured && setting?.source === "database" && !isEditing && (
                              <button onClick={() => deleteSetting(item.settingKey)} className="px-2 py-1 text-[10px] font-medium rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition">
                                Remove
                              </button>
                            )}
                          </div>
                        </div>
                        {isEditing && (
                          <div className="px-4 pb-3 flex gap-2 items-end">
                            <div className="flex-1">
                              <PasswordInput
                                value={editValue}
                                onChange={(e) => setEditValue(e.target.value)}
                                placeholder={configured ? "Enter new key to replace" : "Enter API key"}
                                className="border-slate-300 dark:border-slate-600 text-xs font-mono dark:bg-slate-800 dark:text-slate-100 focus:ring-blue-500 dark:focus:ring-blue-400"
                              />
                            </div>
                            <button
                              onClick={() => saveSetting(item.settingKey)}
                              disabled={settingSaving || !editValue.trim()}
                              className="px-3 py-2 text-xs font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition shrink-0"
                            >
                              {settingSaving ? "Saving..." : "Save"}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                {section.title === "Platform Services" && (
                  <p className="mt-3 text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Transactional email is sent with <strong>Resend</strong> first, then Brevo, then Plunk. Signup verification, password resets, magic links, and invites use whichever key is configured.
                    {" "}<strong>EMAIL_FROM</strong> must match a <em>verified</em> sender on <code className="font-mono text-[10px]">sabujipro.com</code> in Resend (e.g. <code className="font-mono text-[10px]">Sabuji {"<noreply@sabujipro.com>"}</code>).
                    {" "}For Plunk, add <code className="font-mono text-[10px]">sabujipro.com</code> under Domains and publish the DKIM/SPF/MX records in Cloudflare — sending fails until those records verify.
                    {" "}Plunk base URL defaults to <code className="font-mono text-[10px]">https://api.useplunk.com</code> (this project uses <code className="font-mono text-[10px]">https://next-api.useplunk.com</code>).
                  </p>
                )}
                {section.title === "User sign-in (Google OAuth)" && (
                  <p className="mt-3 text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    In Google Cloud Console → Credentials, add authorized redirect URI{" "}
                    <code className="font-mono text-[10px]">https://YOUR_DOMAIN/auth/callback/google</code>
                    . Replace YOUR_DOMAIN with your real app host (same origin as users use to open the login page).
                  </p>
                )}
                {section.title === "Social Listening (mentions)" && (
                  <p className="mt-3 text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Twitter/X Bearer Token is required for Twitter mention polling. Get it from{" "}
                    <a href="https://developer.twitter.com/en/portal/dashboard" target="_blank" rel="noopener noreferrer" className="text-indigo-500 hover:underline">developer.twitter.com</a>
                    . Reddit mentions are collected for free. NewsAPI key (below) also feeds social listening.
                    You must also enable <strong>social_listening</strong> for the agency plan or via the Agency management page.
                  </p>
                )}
                {section.title === "Twitter / X (publishing & OAuth)" && (
                  <p className="mt-3 text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Create an app at{" "}
                    <a href="https://developer.twitter.com/en/portal/dashboard" target="_blank" rel="noopener noreferrer" className="text-indigo-500 hover:underline">developer.twitter.com</a>
                    . Under <em>User authentication settings</em>, enable OAuth 2.0, set callback URL to{" "}
                    <code className="font-mono text-[10px]">https://YOUR_DOMAIN/api/social/connections/callback</code>{" "}
                    (same as Meta / LinkedIn channel OAuth in the block above).
                    The <strong>Client ID</strong> and <strong>Client Secret</strong> are required for connecting Twitter accounts and publishing posts.
                    The <strong>Bearer Token</strong> (above, in Social Listening) is a separate read-only token for mention polling.
                    <strong> Restart social-service after changing these</strong> so the adapter picks up new values.
                  </p>
                )}
                {section.title === "LinkedIn (publishing & OAuth)" && (
                  <p className="mt-3 text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Create an app at{" "}
                    <a href="https://www.linkedin.com/developers/apps" target="_blank" rel="noopener noreferrer" className="text-indigo-500 hover:underline">linkedin.com/developers</a>
                    . Under <em>Auth</em>, copy the <strong>Client ID</strong> and <strong>Client Secret</strong>.
                    Add <code className="font-mono text-[10px]">https://YOUR_DOMAIN/api/social/connections/callback</code> as an authorized redirect URL.
                    Required products: <em>Share on LinkedIn</em> and <em>Sign In with LinkedIn using OpenID Connect</em>.
                    <strong> Restart social-service after changing these</strong> so the adapter picks up new values.
                  </p>
                )}
                {section.title === "AI Provider Keys (fallback / env-level)" && (
                  <p className="mt-3 text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    These keys are <strong>env-level fallbacks</strong> used by intelligence-service, social-service, and clients-service when no LLM provider is configured in the <em>Task Routing</em> section above.
                    The <strong>LLM Providers</strong> section (above) is the primary way to configure AI — keys saved there take priority.
                    <strong>OPENAI_API_KEY</strong> and <strong>GOOGLE_AI_KEY</strong> are for text LLM fallbacks and vision-based brand compliance only — not image or video generation.
                    <strong>AI_MODEL</strong> overrides the default model used by the intelligence and social trend workers.
                  </p>
                )}
                {section.title === "AI media (image & video)" && (
                  <p className="mt-3 text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Image generation uses <strong>Meta Muse Image 2</strong> then <strong>fal.ai</strong> (FLUX / Ideogram). Video uses fal <strong>LTX-2.3 Fast</strong>, then <strong>Wan 2.6 Flash</strong>, then <strong>Muse Video 2</strong>.
                    Get keys from{" "}
                    <a href="https://fal.ai/dashboard/keys" target="_blank" rel="noopener noreferrer" className="text-indigo-500 hover:underline">fal.ai</a>
                    {" "}and{" "}
                    <a href="https://dev.meta.ai/" target="_blank" rel="noopener noreferrer" className="text-indigo-500 hover:underline">Meta Model API</a>.
                    Assign <strong>fal</strong> / <strong>meta</strong> providers under Task Routing → Image / Video generation.
                  </p>
                )}
                {section.title === "Meta / Facebook / Instagram / WhatsApp / Threads" && (
                  <p className="mt-3 text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Create an app at{" "}
                    <a href="https://developers.facebook.com/apps" target="_blank" rel="noopener noreferrer" className="text-indigo-500 hover:underline">developers.facebook.com</a>
                    . <strong>App ID</strong> and <strong>App secret</strong> (Settings → Basic) power Facebook/Instagram page connections, WhatsApp, webhook signature verification, and (by default) Threads. Add{" "}
                    <code className="font-mono text-[10px]">https://YOUR_DOMAIN/api/social/connections/callback</code>{" "}
                    as a <strong>Valid OAuth redirect URI</strong> for Facebook Login / Instagram / Threads products your app uses (same URL for all channel OAuth — the app passes <code className="font-mono text-[10px]">platform</code> in signed state). For <strong>partner user sign-in</strong> with Facebook, also add{" "}
                    <code className="font-mono text-[10px]">https://YOUR_DOMAIN/auth/callback/facebook</code> under Facebook Login. Webhooks: set the same <strong>Verify token</strong> here and in the Meta app&apos;s Webhooks UI.
                    <strong> Threads:</strong> optional <strong>THREADS_APP_ID / THREADS_APP_SECRET</strong> override Meta credentials if you use a separate Threads app; otherwise leave blank.
                    <strong> Ad Library (competitor intel):</strong> <strong>META_AD_LIBRARY_TOKEN</strong> is a long-lived User or System access token with <code className="font-mono text-[10px]">ads_read</code> (or Marketing API access as required by your use case) — not the same as the app secret. The optional <strong>FACEBOOK_APP_ID/SECRET</strong> override Meta for <em>user login only</em>.
                    <strong> Restart social-service</strong> after changing these (auth-service uses a short cache for login keys).
                  </p>
                )}
              </div>
            ))}

            <div className="px-5 py-4">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-3">Sign-in & API status</p>
              <div className="space-y-2">
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-700">
                  <svg className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 11c0 .9-.4 1.7-1 2.3V15a1 1 0 01-2 0v-1.1A4 4 0 1112 11z M12 2a1 1 0 011 1v1.1A7 7 0 1013 9h-2a5 5 0 11-1-3.9V3a1 1 0 011-1z" /></svg>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                      {integrations.platform.googleSignIn?.label ?? "Google sign-in (users)"}
                    </p>
                    <p className={`text-[10px] ${integrations.platform.googleSignIn?.configured ? "text-emerald-600" : "text-amber-600"}`}>
                      {integrations.platform.googleSignIn?.configured
                        ? "Client ID and secret configured (admin panel or environment)"
                        : "Not configured — set Google OAuth Client ID and Secret in the section above or via environment variables on auth-service"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-700">
                  <svg className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" fill="currentColor" viewBox="0 0 24 24"><path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" /></svg>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                      {integrations.platform.facebookSignIn?.label ?? "Facebook sign-in (users)"}
                    </p>
                    <p className={`text-[10px] ${integrations.platform.facebookSignIn?.configured ? "text-emerald-600" : "text-amber-600"}`}>
                      {integrations.platform.facebookSignIn?.configured
                        ? "Configured — uses FACEBOOK_APP_* if set, otherwise META_APP_*"
                        : "Not configured — set Meta App ID/Secret (or Facebook App ID/Secret) above"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-700">
                  <svg className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z M9 12l2 2 4-4" /></svg>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                      {integrations.platform.metaApi?.label ?? "Meta Graph API (Facebook / Instagram / WhatsApp / Threads)"}
                    </p>
                    <p className={`text-[10px] ${integrations.platform.metaApi?.configured ? "text-emerald-600" : "text-amber-600"}`}>
                      {integrations.platform.metaApi?.configured
                        ? "App ID + Secret configured — required for posting, OAuth, and webhook verification"
                        : "Not configured — Meta posting, WhatsApp, Threads, and Meta webhooks will fail"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-700">
                  <svg className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" fill="currentColor" viewBox="0 0 24 24"><path d="M3 5h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49A1.003 1.003 0 0020 4H5.21l-.94-2H1v2h2zm5 16c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm10 0c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2z" /></svg>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                      {integrations.platform.whatsappWebhook?.label ?? "WhatsApp webhook verification"}
                    </p>
                    <p className={`text-[10px] ${integrations.platform.whatsappWebhook?.configured ? "text-emerald-600" : "text-amber-600"}`}>
                      {integrations.platform.whatsappWebhook?.configured
                        ? "Configured — Pulse lead WhatsApp confirmation will accept signed callbacks"
                        : "Set Meta App Secret + WhatsApp / Meta verify token above. Without these, POST /webhooks/whatsapp returns 503"}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-5 py-4">
              <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-700">
                <svg className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{integrations.platform.encryption.label}</p>
                  <p className={`text-[10px] ${integrations.platform.encryption.configured ? "text-emerald-600" : "text-amber-600"}`}>
                    {integrations.platform.encryption.configured ? "Configured (environment variable — not editable from UI)" : "Not configured"}
                  </p>
                </div>
              </div>
            </div>
            {integrations.clientsIntegrations && (
              <div className="px-5 py-4">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-3">AI Environment Fallback Keys</p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { name: "Claude (Anthropic)", set: integrations.clientsIntegrations.ai.claude },
                    { name: "OpenAI", set: integrations.clientsIntegrations.ai.openai },
                    { name: "Google / Gemini", set: integrations.clientsIntegrations.ai.google },
                  ].map((k) => (
                    <div key={k.name} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${k.set ? "bg-emerald-500" : "bg-slate-300"}`} />
                      <span className="text-xs text-slate-700 dark:text-slate-200">{k.name}</span>
                    </div>
                  ))}
                </div>
                <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-2">Used when no DB-configured provider is available. Managed via environment variables.</p>
              </div>
            )}
          </div>
        ) : (
          <div className="p-8 text-center text-sm text-slate-400 dark:text-slate-500">Could not load integration status</div>
        )}
      </div>

      {/* Branding & Business Settings */}
      <div id="branding-settings" className="mb-8 scroll-mt-6 bg-white dark:bg-slate-900/95 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Branding &amp; Business Settings</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Configurable platform-wide settings stored in the database</p>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {([
            {
              title: "Email & Branding",
              items: [
                { settingKey: "EMAIL_FROM", icon: "M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z", placeholder: "e.g. Acme <noreply@yourdomain.com>" },
                { settingKey: "PLATFORM_NAME", icon: "M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4", placeholder: "e.g. Acme Agency Hub" },
                { settingKey: "APP_URL", icon: "M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1", placeholder: `e.g. ${CANONICAL_SITE_ORIGIN}` },
                { settingKey: "SALES_CONTACT_EMAIL", icon: "M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207", placeholder: "e.g. sales@yourcompany.com" },
              ],
            },
            {
              title: "Credits & Billing",
              items: [
                { settingKey: "CREDITS_PER_PACK", icon: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4", placeholder: "e.g. 10" },
                { settingKey: "CREDIT_PACK_PRICE_CENTS", icon: "M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z", placeholder: "e.g. 500 (= $5.00)" },
              ],
            },
            {
              title: "Visual identity",
              items: [
                { settingKey: "PLATFORM_LOGO_URL", icon: "M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14", placeholder: "https://cdn.yourdomain.com/logo.png" },
                { settingKey: "PLATFORM_FAVICON_URL", icon: "M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14", placeholder: "https://cdn.yourdomain.com/favicon.ico" },
                { settingKey: "PLATFORM_PRIMARY_COLOR", icon: "M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01", placeholder: "e.g. #4f46e5" },
                { settingKey: "PLATFORM_TAGLINE", icon: "M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z", placeholder: "Short marketing tagline" },
              ],
            },
            {
              title: "File storage (S3 or local)",
              items: [
                { settingKey: "AWS_S3_BUCKET", icon: "M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4", placeholder: "my-uploads-bucket" },
                { settingKey: "AWS_ACCESS_KEY_ID", icon: "M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z", placeholder: "AKIA…" },
                { settingKey: "AWS_SECRET_ACCESS_KEY", icon: "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z", placeholder: "Secret key", sensitive: true },
                { settingKey: "AWS_REGION", icon: "M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z", placeholder: "e.g. me-central-1" },
                { settingKey: "AWS_S3_PUBLIC_URL", icon: "M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1", placeholder: "https://cdn.yourdomain.com" },
                { settingKey: "UPLOAD_DIR", icon: "M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z", placeholder: "e.g. uploads" },
              ],
            },
          ] as const).map((section) => (
            <div key={section.title} className="px-5 py-4">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-3">{section.title}</p>
              {section.title === "File storage (S3 or local)" && (
                <p className="mb-3 text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Values saved here are the <strong>source of truth</strong> and override any matching Railway / environment variables. The <em>via</em> badge below each row tells you whether the live value is coming from the admin panel or an env var.
                </p>
              )}
              <div className="space-y-2">
                {section.items.map((item) => {
                  const setting = platformSettings.find((s) => s.key === item.settingKey);
                  const isEditing = editingKey === item.settingKey;
                  const configured = setting ? setting.source !== "not_set" : false;

                  return (
                    <div key={item.settingKey} className="rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-700 overflow-hidden">
                      <div className="flex items-center gap-3 px-4 py-3">
                        <svg className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d={item.icon} /></svg>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{setting?.label || item.settingKey}</p>
                          <p className={`text-[10px] ${configured ? "text-emerald-600" : "text-slate-400"}`}>
                            {configured
                              ? `${setting?.maskedValue || "Set"} · via ${setting?.source === "database" ? "admin panel" : "environment variable"}`
                              : "Not set — using default"}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => { if (isEditing) { setEditingKey(null); setEditValue(""); } else { setEditingKey(item.settingKey); setEditValue(""); } }}
                            className="px-2 py-1 text-[10px] font-medium rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition"
                          >
                            {isEditing ? "Cancel" : configured ? "Update" : "Set"}
                          </button>
                          {configured && setting?.source === "database" && !isEditing && (
                            <button onClick={() => deleteSetting(item.settingKey)} className="px-2 py-1 text-[10px] font-medium rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition">
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                      {isEditing && (
                        <div className="px-4 pb-3 flex gap-2 items-end">
                          {"sensitive" in item && item.sensitive ? (
                            <PasswordInput
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              placeholder={item.placeholder}
                              className="flex-1 border-slate-300 dark:border-slate-600 text-xs font-mono dark:bg-slate-800 dark:text-slate-100 focus:ring-blue-500 dark:focus:ring-blue-400"
                            />
                          ) : (
                            <input
                              type="text"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              placeholder={item.placeholder}
                              className="flex-1 px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-indigo-500 dark:focus:border-indigo-400 outline-none"
                            />
                          )}
                          <button
                            onClick={() => saveSetting(item.settingKey)}
                            disabled={settingSaving || !editValue.trim()}
                            className="px-3 py-2 text-xs font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition shrink-0"
                          >
                            {settingSaving ? "Saving..." : "Save"}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

            {/* Strategy guide */}
      <div className="mt-8 bg-indigo-50/50 dark:bg-indigo-950/30 rounded-xl border border-indigo-100 dark:border-indigo-900/40 p-6">
        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-3">Multi-API Strategy Guide</h3>
        <div className="text-sm text-slate-700 dark:text-slate-300 space-y-3">
          <p>
            Configure multiple AI providers and assign priorities. The platform will use the highest-priority
            active provider for each task. If one fails, it falls back to the next.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-white dark:bg-slate-900/80 rounded-lg p-3 border border-indigo-100 dark:border-indigo-900/40">
              <p className="font-medium text-indigo-800 dark:text-indigo-300 mb-1">Cost optimization</p>
              <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-1 list-disc pl-4">
                <li>Use <strong>GPT-4o-mini</strong> or <strong>Gemini Flash</strong> for content generation (cheap, fast)</li>
                <li>Use <strong>Claude Sonnet</strong> for strategy (higher quality reasoning)</li>
                <li>Use <strong>Groq / Llama</strong> for simple tasks (near-free, very fast)</li>
              </ul>
            </div>
            <div className="bg-white dark:bg-slate-900/80 rounded-lg p-3 border border-indigo-100 dark:border-indigo-900/40">
              <p className="font-medium text-indigo-800 dark:text-indigo-300 mb-1">Reliability</p>
              <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-1 list-disc pl-4">
                <li>Set Anthropic as priority 0 (primary) and OpenAI as priority 1 (fallback)</li>
                <li>If Claude is down, requests auto-route to GPT</li>
                <li>Disable a provider temporarily without deleting its config</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
      {dialog}
    </div>
  );
}
