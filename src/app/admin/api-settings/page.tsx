"use client";

import { useEffect, useState, useCallback } from "react";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useAdminToken } from "../AdminTokenProvider";
import { messageFromApi } from "@/lib/errors";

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
  { id: "strategy", label: "Strategy generation", desc: "Marketing strategy and plans" },
  { id: "content", label: "Content generation", desc: "Captions, hashtags, posts" },
  { id: "discovery", label: "Discovery / follow-ups", desc: "Brand onboarding questions" },
  { id: "trend_analysis", label: "Trend analysis", desc: "Social media trends insights" },
] as const;

type AiAssignments = Record<string, { configId: string; provider: string; displayName: string; model: string; isActive: boolean }[]>;

type ApiTestResult = { id: string; provider: string; displayName: string; model: string; status: "ok" | "error"; message?: string };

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
      }
    } finally {
      setSaving(false);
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
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      {AI_ACTIONS.map((action) => {
        const chain = assignments[action.id] ?? [];
        const isEditing = editing === action.id;

        return (
          <div
            key={action.id}
            className="border-b border-slate-100 last:border-b-0 px-5 py-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-medium text-slate-900">{action.label}</p>
                <p className="text-xs text-slate-500">{action.desc}</p>
              </div>
              <div className="flex items-center gap-2">
                {!isEditing ? (
                  <>
                    <div className="flex flex-wrap gap-1.5">
                      {chain.length === 0 ? (
                        <span className="text-xs text-slate-400">Env fallback</span>
                      ) : (
                        chain.map((c, i) => (
                          <span
                            key={c.configId}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs"
                          >
                            {i === 0 ? "1" : String(i + 1)}. {c.displayName}
                          </span>
                        ))
                      )}
                    </div>
                    <button
                      onClick={() => handleEdit(action.id)}
                      className="text-xs text-indigo-600 hover:underline"
                    >
                      Edit
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => {
                      setEditing(null);
                      setSelected([]);
                    }}
                    className="text-xs text-slate-500 hover:underline"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>

            {isEditing && (
              <div className="mt-4 p-3 bg-slate-50 rounded-lg">
                <p className="text-xs text-slate-600 mb-2">
                  Add providers in order (first = primary, then fallbacks). Only active providers shown.
                </p>
                <div className="flex flex-wrap gap-2 mb-3">
                  {configs.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleConfig(c.id)}
                      className={`px-2.5 py-1 rounded text-xs font-medium ${
                        selected.includes(c.id)
                          ? "bg-indigo-100 text-indigo-800"
                          : "bg-slate-200 text-slate-600 hover:bg-slate-300"
                      }`}
                    >
                      {c.displayName}
                    </button>
                  ))}
                </div>
                {selected.length > 0 && (
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs text-slate-500">Order:</span>
                    {selected.map((id, i) => {
                      const c = configs.find((x) => x.id === id);
                      if (!c) return null;
                      return (
                        <div
                          key={id}
                          className="flex items-center gap-1 px-2 py-1 bg-white rounded border border-slate-200"
                        >
                          <button
                            type="button"
                            onClick={() => moveUp(i)}
                            className="text-slate-400 hover:text-slate-600 disabled:opacity-30"
                            disabled={i === 0}
                          >
                            ↑
                          </button>
                          <span className="text-xs">
                            {i + 1}. {c.displayName}
                          </span>
                          <button
                            type="button"
                            onClick={() => moveDown(i)}
                            className="text-slate-400 hover:text-slate-600 disabled:opacity-30"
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
                  className="mt-3 px-3 py-1.5 bg-indigo-600 text-white rounded text-xs hover:bg-indigo-700 disabled:opacity-50"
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
    models: ["claude-sonnet-4-20250514", "claude-3-5-haiku-20241022", "claude-3-opus-20240229"],
    defaultModel: "claude-sonnet-4-20250514",
  },
  openai: {
    displayName: "OpenAI (GPT)",
    models: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "gpt-3.5-turbo"],
    defaultModel: "gpt-4o-mini",
  },
  google: {
    displayName: "Google (Gemini)",
    models: ["gemini-2.0-flash", "gemini-1.5-pro", "gemini-1.5-flash"],
    defaultModel: "gemini-2.0-flash",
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
};

const EMPTY_AI_ASSIGNMENTS: AiAssignments = {
  strategy: [],
  content: [],
  discovery: [],
  trend_analysis: [],
};

export default function ApiSettingsPage() {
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
    model: "claude-sonnet-4-20250514",
    maxTokens: 4000,
    costPer1kIn: 0.003,
    costPer1kOut: 0.015,
    notes: "",
    priority: 0,
    isActive: true,
  });

  const [testResults, setTestResults] = useState<ApiTestResult[] | null>(null);
  const [testLoading, setTestLoading] = useState(false);

  const fetchConfigs = async () => {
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
    setLoading(false);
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
  }, []);

  const resetForm = () => {
    setForm({
      provider: "anthropic",
      displayName: "Anthropic (Claude)",
      apiKey: "",
      model: "claude-sonnet-4-20250514",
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
    if (!confirm("Delete this API provider config?")) return;
    await apiFetch(`/api/admin/api-settings?id=${id}`, { method: "DELETE" });
    fetchConfigs();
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
      <div className="flex items-center justify-center h-64">
        <div className="text-slate-500">Loading API settings...</div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">API Settings</h1>
          <p className="text-sm text-slate-500 mt-1">
            Configure AI providers for strategy and content generation. Active providers are used in order of priority.
          </p>
        </div>
        <button
          onClick={() => { resetForm(); setShowAdd(true); }}
          className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium"
        >
          Add provider
        </button>
      </div>

      <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50/90 p-4 text-sm text-slate-800">
        <p className="font-semibold text-slate-900 mb-2">Where API keys and URLs belong</p>
        <ul className="list-disc pl-5 space-y-2 text-slate-700">
          <li>
            <strong>This page</strong> — Platform LLM providers (Anthropic, OpenAI, Gemini, etc.), tests, and{" "}
            <strong>AI action assignments</strong> below. Agency partners manage their own keys under{" "}
            <strong>Dashboard → API Interface</strong> (<code className="text-xs bg-white/90 px-1 rounded border border-amber-100">/dashboard/api-settings</code>).
          </li>
          <li>
            <strong>Railway → clients-service</strong> — Pulse <em>online footprint</em> (not stored here):{" "}
            <code className="text-xs bg-white/90 px-1 rounded border border-amber-100">GOOGLE_CSE_API_KEY</code>,{" "}
            <code className="text-xs bg-white/90 px-1 rounded border border-amber-100">GOOGLE_CSE_CX</code>,{" "}
            <code className="text-xs bg-white/90 px-1 rounded border border-amber-100">NEWS_API_KEY</code>,{" "}
            <code className="text-xs bg-white/90 px-1 rounded border border-amber-100">YOUTUBE_DATA_API_KEY</code>.
            From repo root: export those variables, then run{" "}
            <code className="text-xs bg-white/90 px-1 rounded border border-amber-100">./scripts/railway-set-api-keys.sh</code>.
          </li>
          <li>
            <strong>BFF + backends</strong> — <code className="text-xs bg-white/90 px-1 rounded border border-amber-100">NEXTAUTH_URL</code>,{" "}
            <code className="text-xs bg-white/90 px-1 rounded border border-amber-100">*_SERVICE_URL</code>, secrets:{" "}
            <code className="text-xs bg-white/90 px-1 rounded border border-amber-100">./scripts/railway-set-variables.sh</code>.
            Full checklist: <code className="text-xs bg-white/90 px-1 rounded border border-amber-100">docs/RAILWAY_VARIABLES_CHECKLIST.md</code>.
          </li>
        </ul>
      </div>

      {/* API status test */}
      <div className="mb-6 bg-white rounded-xl border border-slate-200 p-4">
        <h2 className="text-lg font-semibold text-slate-900 mb-2">API status</h2>
        <p className="text-sm text-slate-500 mb-3">
          Test each provider’s connection and key. Run after adding or changing keys.
        </p>
        <button
          type="button"
          onClick={() => testApiConnections()}
          disabled={testLoading || configs.length === 0}
          className="px-3 py-1.5 bg-slate-100 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {testLoading ? "Testing…" : "Test all providers"}
        </button>
        {testResults != null && (
          <div className="mt-3 space-y-2">
            {testResults.map((r) => (
              <div
                key={r.id || r.displayName}
                className={`flex items-center gap-3 text-sm ${r.status === "ok" ? "text-emerald-700" : "text-red-700"}`}
              >
                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${r.status === "ok" ? "bg-emerald-500" : "bg-red-500"}`} />
                <span className="font-medium">{r.displayName || r.provider || "—"}</span>
                <span>{r.status === "ok" ? "OK" : r.message ?? "Error"}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Provider cards */}
      <div className="space-y-3 mb-8">
        {configs.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center">
            <p className="text-slate-500 mb-2">No API providers configured yet.</p>
            <p className="text-sm text-slate-400">
              The application falls back to <code className="bg-slate-100 px-1 rounded">CLAUDE_API_KEY</code> and <code className="bg-slate-100 px-1 rounded">AI_MODEL</code> env vars if no providers are configured here.
            </p>
          </div>
        ) : (
          configs.map((c) => (
            <div
              key={c.id}
              className={`bg-white rounded-xl border ${
                c.isActive ? "border-slate-200" : "border-slate-200 opacity-60"
              } p-4`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-2.5 h-2.5 rounded-full ${c.isActive ? "bg-emerald-500" : "bg-slate-300"}`}
                  />
                  <div>
                    <p className="font-medium text-slate-900">{c.displayName}</p>
                    <p className="text-xs text-slate-500">
                      {c.provider} / {c.model} · Priority {c.priority} · Max {c.maxTokens} tokens
                    </p>
                    <p className="text-xs text-slate-400">
                      Key: {c.apiKey} · Cost: ${c.costPer1kIn}/1K in, ${c.costPer1kOut}/1K out
                    </p>
                    {c.notes && <p className="text-xs text-slate-400 mt-1">{c.notes}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => testApiConnections(c.id)}
                    disabled={testLoading}
                    className="px-2 py-1 rounded text-xs bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-50"
                  >
                    Test
                  </button>
                  <button
                    onClick={() => handleToggleActive(c)}
                    className={`px-2 py-1 rounded text-xs ${
                      c.isActive
                        ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {c.isActive ? "Active" : "Inactive"}
                  </button>
                  <button
                    onClick={() => startEdit(c)}
                    className="text-xs text-indigo-600 hover:underline"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(c.id)}
                    className="text-xs text-red-600 hover:underline"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add / Edit form */}
      {showAdd && (
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">
            {editId ? "Edit provider" : "Add provider"}
          </h2>
          {error && (
            <div className="mb-4 p-3 bg-red-50 text-red-700 rounded text-sm">{error}</div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Provider</label>
              <select
                value={form.provider}
                onChange={(e) => handleProviderChange(e.target.value)}
                disabled={!!editId}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm disabled:bg-slate-100"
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
              <label className="block text-sm font-medium text-slate-700 mb-1">Display name</label>
              <input
                type="text"
                value={form.displayName}
                onChange={(e) => setForm((f) => ({ ...f, displayName: e.target.value }))}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">API Key</label>
              <PasswordInput
                value={form.apiKey}
                onChange={(e) => setForm((f) => ({ ...f, apiKey: e.target.value }))}
                placeholder={editId ? "Leave blank to keep current" : "sk-..."}
                className="border-slate-300 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Model</label>
              {PROVIDER_PRESETS[form.provider] ? (
                <select
                  value={form.model}
                  onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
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
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                />
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Max tokens</label>
              <input
                type="number"
                value={form.maxTokens}
                onChange={(e) => setForm((f) => ({ ...f, maxTokens: parseInt(e.target.value) || 4000 }))}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Priority (lower = used first)</label>
              <input
                type="number"
                value={form.priority}
                onChange={(e) => setForm((f) => ({ ...f, priority: parseInt(e.target.value) || 0 }))}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Cost per 1K input tokens ($)</label>
              <input
                type="number"
                step="0.001"
                value={form.costPer1kIn}
                onChange={(e) => setForm((f) => ({ ...f, costPer1kIn: parseFloat(e.target.value) || 0 }))}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Cost per 1K output tokens ($)</label>
              <input
                type="number"
                step="0.001"
                value={form.costPer1kOut}
                onChange={(e) => setForm((f) => ({ ...f, costPer1kOut: parseFloat(e.target.value) || 0 }))}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">Notes</label>
              <textarea
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                rows={2}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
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
                <span className="text-sm text-slate-700">Active</span>
              </label>
            </div>
          </div>
          <div className="flex gap-3 mt-6">
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 text-sm"
            >
              {saving ? "Saving..." : editId ? "Update" : "Create"}
            </button>
            <button
              onClick={resetForm}
              className="px-4 py-2 text-slate-600 hover:text-slate-900 text-sm"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* AI Action Assignments — Platform admin only */}
      <div className="mt-10 mb-8">
        <h2 className="text-lg font-semibold text-slate-900 mb-2">AI Action Assignments</h2>
        <p className="text-sm text-slate-500 mb-4">
          Assign which API provider is used for each AI action. Set fallback order — if the primary fails, the next is tried.
        </p>
        <AiActionAssignments
          configs={configs.filter((c) => c.isActive)}
          assignments={aiAssignments}
          onSave={fetchConfigs}
          apiFetch={apiFetch}
        />
      </div>

      {/* Strategy guide */}
      <div className="mt-8 bg-indigo-50/50 rounded-xl border border-indigo-100 p-6">
        <h3 className="text-lg font-semibold text-slate-900 mb-3">Multi-API Strategy Guide</h3>
        <div className="text-sm text-slate-700 space-y-3">
          <p>
            Configure multiple AI providers and assign priorities. The platform will use the highest-priority
            active provider for each task. If one fails, it falls back to the next.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-white rounded-lg p-3 border border-indigo-100">
              <p className="font-medium text-indigo-800 mb-1">Cost optimization</p>
              <ul className="text-xs text-slate-600 space-y-1 list-disc pl-4">
                <li>Use <strong>GPT-4o-mini</strong> or <strong>Gemini Flash</strong> for content generation (cheap, fast)</li>
                <li>Use <strong>Claude Sonnet</strong> for strategy (higher quality reasoning)</li>
                <li>Use <strong>Groq / Llama</strong> for simple tasks (near-free, very fast)</li>
              </ul>
            </div>
            <div className="bg-white rounded-lg p-3 border border-indigo-100">
              <p className="font-medium text-indigo-800 mb-1">Reliability</p>
              <ul className="text-xs text-slate-600 space-y-1 list-disc pl-4">
                <li>Set Anthropic as priority 0 (primary) and OpenAI as priority 1 (fallback)</li>
                <li>If Claude is down, requests auto-route to GPT</li>
                <li>Disable a provider temporarily without deleting its config</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
