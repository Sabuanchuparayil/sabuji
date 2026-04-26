"use client";

import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useDashboardFetch } from "../DashboardTokenProvider";
import { messageFromApi } from "@/lib/errors";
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

type ApiTestResult = {
  id: string;
  provider: string;
  displayName: string;
  model: string;
  status: "ok" | "error";
  message?: string;
};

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
};

export default function ApiSettingsPage() {
  const { requestConfirm, dialog } = useConfirm();
  const apiFetch = useDashboardFetch();
  const [configs, setConfigs] = useState<ApiConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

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

  const fetchConfigs = useCallback(async () => {
    const res = await apiFetch("/api/agency/api-settings");
    if (res.ok) {
      const data = await res.json();
      setConfigs(Array.isArray(data) ? data : data.configs ?? []);
      setError("");
    } else if (res.status === 400) {
      const errData = await res.json().catch(() => ({}));
      setError(messageFromApi(res.status, errData?.error) || "Unable to load API settings.");
    } else {
      const errData = await res.json().catch(() => ({}));
      setError(messageFromApi(res.status, errData?.error) || "Failed to load API settings.");
    }
    setLoading(false);
  }, [apiFetch]);

  const testApiConnections = async (id?: string) => {
    setTestLoading(true);
    setTestResults(null);
    try {
      const res = await apiFetch("/api/agency/api-settings/test", {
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
  }, [fetchConfigs]);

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
      const res = await apiFetch("/api/agency/api-settings", {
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
      const res = await apiFetch(`/api/agency/api-settings/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        toast.error(typeof d?.error === "string" ? d.error : "Failed to delete configuration");
        return;
      }
      fetchConfigs();
    } catch {
      toast.error("Network error deleting configuration");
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
    await apiFetch(`/api/agency/api-settings/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !c.isActive }),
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
      {error && !showAdd && (
        <div className="mb-6 p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-sm">
          {error}
        </div>
      )}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">API Settings</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Configure AI provider keys for your agency (own-API plans). They are used in priority order.
          </p>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-2">
            <strong>Task routing</strong> (which model runs Content vs Discovery, brand voice, etc.) is set by the <strong>platform admin</strong> in{" "}
            <a href="/admin/api-settings" className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium">Admin → API &amp; Platform</a>
            → <em>LLM providers &amp; task routing</em> → AI Action Assignments. Pulse / Serper / Meta keys are also set there.
          </p>
        </div>
        <button
          onClick={() => { resetForm(); setShowAdd(true); }}
          className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium"
        >
          Add provider
        </button>
      </div>

      {/* API status test */}
      <div className="mb-6 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-4">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2">API status</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">
          Test each provider&apos;s connection and key. Run after adding or changing keys.
        </p>
        <button
          type="button"
          onClick={() => testApiConnections()}
          disabled={testLoading || configs.length === 0}
          className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg text-sm font-medium hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {testLoading ? "Testing\u2026" : "Test all providers"}
        </button>
        {testResults != null && (
          <div className="mt-3 space-y-2">
            {testResults.map((r) => (
              <div
                key={r.id || r.displayName}
                className={`flex items-center gap-3 text-sm ${r.status === "ok" ? "text-emerald-700" : "text-red-700"}`}
              >
                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${r.status === "ok" ? "bg-emerald-500" : "bg-red-500"}`} />
                <span className="font-medium">{r.displayName || r.provider || "\u2014"}</span>
                <span>{r.status === "ok" ? "OK" : r.message ?? "Error"}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Provider cards */}
      <div className="space-y-3 mb-8">
        {configs.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-8 text-center">
            <p className="text-slate-500 dark:text-slate-400 mb-2">No API providers configured yet.</p>
            <p className="text-sm text-slate-400 dark:text-slate-500">
              Click &quot;Add provider&quot; above to configure your first AI provider.
            </p>
          </div>
        ) : (
          configs.map((c) => (
            <div
              key={c.id}
              className={`bg-white dark:bg-slate-900 rounded-xl border ${
                c.isActive ? "border-slate-200 dark:border-slate-700" : "border-slate-200 dark:border-slate-700 opacity-60"
              } p-4`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-2.5 h-2.5 rounded-full ${c.isActive ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-600"}`}
                  />
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-100">{c.displayName}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {c.provider} / {c.model} · Priority {c.priority} · Max {c.maxTokens} tokens
                    </p>
                    <p className="text-xs text-slate-400 dark:text-slate-500">
                      Key: {c.apiKey} · Cost: ${c.costPer1kIn}/1K in, ${c.costPer1kOut}/1K out
                    </p>
                    {c.notes && <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">{c.notes}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => testApiConnections(c.id)}
                    disabled={testLoading}
                    className="px-2 py-1 rounded text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50"
                  >
                    Test
                  </button>
                  <button
                    onClick={() => handleToggleActive(c)}
                    className={`px-2 py-1 rounded text-xs ${
                      c.isActive
                        ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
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
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            {editId ? "Edit provider" : "Add provider"}
          </h2>
          {error && (
            <div className="mb-4 p-3 bg-red-50 text-red-700 rounded text-sm">{error}</div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Provider</label>
              <select
                value={form.provider}
                onChange={(e) => handleProviderChange(e.target.value)}
                disabled={!!editId}
                className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:bg-slate-100 dark:disabled:bg-slate-800/80"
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
                className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">API Key</label>
              <PasswordInput
                value={form.apiKey}
                onChange={(e) => setForm((f) => ({ ...f, apiKey: e.target.value }))}
                placeholder={editId ? "Leave blank to keep current" : "sk-..."}
                className="border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Model</label>
              {PROVIDER_PRESETS[form.provider] ? (
                <select
                  value={form.model}
                  onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
                  className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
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
                  className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Max tokens</label>
              <input
                type="number"
                value={form.maxTokens}
                onChange={(e) => setForm((f) => ({ ...f, maxTokens: parseInt(e.target.value) || 4000 }))}
                className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Priority (lower = used first)</label>
              <input
                type="number"
                value={form.priority}
                onChange={(e) => setForm((f) => ({ ...f, priority: parseInt(e.target.value) || 0 }))}
                className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Cost per 1K input tokens ($)</label>
              <input
                type="number"
                step="0.001"
                value={form.costPer1kIn}
                onChange={(e) => setForm((f) => ({ ...f, costPer1kIn: parseFloat(e.target.value) || 0 }))}
                className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Cost per 1K output tokens ($)</label>
              <input
                type="number"
                step="0.001"
                value={form.costPer1kOut}
                onChange={(e) => setForm((f) => ({ ...f, costPer1kOut: parseFloat(e.target.value) || 0 }))}
                className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Notes</label>
              <textarea
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                rows={2}
                className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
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
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 text-sm"
            >
              {saving ? "Saving..." : editId ? "Update" : "Create"}
            </button>
            <button
              onClick={resetForm}
              className="px-4 py-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 text-sm"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Strategy guide */}
      <div className="mt-8 bg-indigo-50/50 dark:bg-slate-900/80 rounded-xl border border-indigo-100 dark:border-indigo-900/40 p-6">
        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-3">Provider Strategy Tips</h3>
        <div className="text-sm text-slate-700 dark:text-slate-300 space-y-3">
          <p>
            Configure multiple AI providers and set priorities. The highest-priority active provider
            is used first; if it fails, the next one is tried automatically.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-white dark:bg-slate-900/80 rounded-lg p-3 border border-indigo-100 dark:border-indigo-900/40">
              <p className="font-medium text-indigo-800 dark:text-indigo-200 mb-1">Cost optimization</p>
              <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-1 list-disc pl-4">
                <li>Use <strong>GPT-4o-mini</strong> or <strong>Gemini Flash</strong> for everyday content (cheap, fast)</li>
                <li>Reserve <strong>Claude Sonnet</strong> for strategy generation (higher quality)</li>
                <li>Use <strong>Groq</strong> for simple tasks (near-free, very fast)</li>
              </ul>
            </div>
            <div className="bg-white dark:bg-slate-900/80 rounded-lg p-3 border border-indigo-100 dark:border-indigo-900/40">
              <p className="font-medium text-indigo-800 dark:text-indigo-200 mb-1">Reliability</p>
              <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-1 list-disc pl-4">
                <li>Add two providers so one can fall back to the other</li>
                <li>Set priority 0 for primary, priority 1 for fallback</li>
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
