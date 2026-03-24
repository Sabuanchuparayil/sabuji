"use client";

import { useEffect, useState } from "react";
import { messageFromApi } from "@/lib/errors";
import { validatePassword } from "@/lib/passwordValidation";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useDashboardFetch } from "../DashboardTokenProvider";
import { useWhiteLabel } from "@/components/providers/WhiteLabelProvider";

interface AgencyMe {
  email: string;
  name?: string;
  agency?: { id: string; name: string; slug: string; plan?: string; credits?: number | null; creditExempt?: boolean; partnerType?: string; partnerStatus?: string };
  agencyRole?: string;
  isPlatformAdmin?: boolean;
  permissions?: string[];
}

interface AgencyFeatures {
  own_api: boolean;
  api_access?: boolean;
  trend_intelligence: boolean;
  ad_management: boolean;
}

interface AgencyApiConfigItem {
  id: string;
  provider: string;
  displayName: string;
  model: string;
  isActive: boolean;
  maxTokens: number;
  apiKey?: string;
}

interface ApiUsageRow {
  action: string;
  count: number;
  month: string;
}

const PROVIDERS: Record<string, { displayName: string; defaultModel: string; models: string[] }> = {
  anthropic: { displayName: "Anthropic (Claude)", defaultModel: "claude-sonnet-4-20250514", models: ["claude-sonnet-4-20250514", "claude-3-5-sonnet-20241022", "claude-3-haiku-20240307"] },
  openai: { displayName: "OpenAI (GPT)", defaultModel: "gpt-4o-mini", models: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo"] },
  google: { displayName: "Google (Gemini)", defaultModel: "gemini-2.0-flash", models: ["gemini-2.0-flash", "gemini-1.5-pro", "gemini-1.5-flash"] },
  groq: { displayName: "Groq", defaultModel: "llama-3.3-70b-versatile", models: ["llama-3.3-70b-versatile", "mixtral-8x7b-32768"] },
};

export default function SettingsPage() {
  const apiFetch = useDashboardFetch();
  const { brandLabel } = useWhiteLabel();
  const exportSlug =
    brandLabel.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "workspace";
  const [me, setMe] = useState<AgencyMe | null>(null);
  const [needsPasswordSetup, setNeedsPasswordSetup] = useState(false);
  const [features, setFeatures] = useState<AgencyFeatures | null>(null);
  const [apiConfigs, setApiConfigs] = useState<AgencyApiConfigItem[]>([]);
  const [editName, setEditName] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [apiForm, setApiForm] = useState({ provider: "anthropic", displayName: "Anthropic (Claude)", apiKey: "", model: "claude-sonnet-4-20250514", isActive: true, maxTokens: 4000 });
  const [apiSaving, setApiSaving] = useState(false);
  const [apiError, setApiError] = useState("");
  const [apiSuccess, setApiSuccess] = useState("");
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<Record<string, { status: string; message?: string }>>({});
  const [testingNew, setTestingNew] = useState(false);
  const [testNewResult, setTestNewResult] = useState<{ status: string; message?: string } | null>(null);
  const [apiUsage, setApiUsage] = useState<ApiUsageRow[]>([]);
  const [usageTotal, setUsageTotal] = useState(0);
  const [exportLoading, setExportLoading] = useState(false);
  const [exportError, setExportError] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const hasPermission = (permission: string) => (me?.isPlatformAdmin === true) || (me?.permissions?.includes(permission) ?? false);

  useEffect(() => {
    apiFetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.needsPasswordSetup) setNeedsPasswordSetup(true);
      })
      .catch(() => {});
    apiFetch("/api/agency/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        setMe(data);
        if (data?.name != null) setEditName(data.name);
      })
      .catch(() => setMe(null));
    apiFetch("/api/agency/features")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => setFeatures(data ?? { own_api: false, api_access: false, trend_intelligence: false, ad_management: false }))
      .catch(() => setFeatures(null));
  }, [apiFetch]);

  useEffect(() => {
    if (!(features?.own_api || features?.api_access)) return;
    apiFetch("/api/agency/api-settings")
      .then((r) => (r.ok ? r.json() : []))
      .then((list: AgencyApiConfigItem[]) => setApiConfigs(Array.isArray(list) ? list : []))
      .catch(() => setApiConfigs([]));
    apiFetch("/api/agency/api-usage")
      .then((r) => (r.ok ? r.json() : { rows: [], total: 0 }))
      .then((data) => {
        setApiUsage(Array.isArray(data.rows) ? data.rows : []);
        setUsageTotal(data.total ?? 0);
      })
      .catch(() => {});
  }, [features?.own_api, features?.api_access, apiFetch]);

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileError("");
    setProfileSuccess(false);
    try {
      const res = await apiFetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editName.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setProfileError(messageFromApi(res.status, data.error));
        return;
      }
      setProfileSuccess(true);
      setMe((prev) => (prev ? { ...prev, name: editName.trim() } : null));
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match");
      return;
    }
    const pwCheck = validatePassword(newPassword);
    if (!pwCheck.valid) {
      setPasswordError(pwCheck.message ?? "Invalid password");
      return;
    }
    if (!needsPasswordSetup && !currentPassword.trim()) {
      setPasswordError("Current password is required");
      return;
    }
    setPasswordSaving(true);
    setPasswordError("");
    setPasswordSuccess(false);
    try {
      const body = needsPasswordSetup
        ? { newPassword }
        : { currentPassword, newPassword };
      const res = await apiFetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPasswordError(messageFromApi(res.status, data.error));
        return;
      }
      setPasswordSuccess(true);
      setNeedsPasswordSetup(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleProviderChange = (provider: string) => {
    const p = PROVIDERS[provider];
    if (p) setApiForm((f) => ({ ...f, provider, displayName: p.displayName, model: p.defaultModel }));
    else setApiForm((f) => ({ ...f, provider }));
    setTestNewResult(null);
  };

  const handleSaveApiConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiForm.apiKey.trim()) {
      setApiError("API key is required");
      return;
    }
    setApiSaving(true);
    setApiError("");
    setApiSuccess("");
    try {
      const res = await apiFetch("/api/agency/api-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(apiForm),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setApiError((data.error as string) || "Failed to save");
        return;
      }
      setApiConfigs((prev) => [...prev.filter((c) => !(c.provider === data.provider)), { ...data, apiKey: undefined }]);
      setApiForm((f) => ({ ...f, apiKey: "" }));
      setApiSuccess("API configuration saved successfully");
      setTestNewResult(null);
      setTimeout(() => setApiSuccess(""), 3000);
    } finally {
      setApiSaving(false);
    }
  };

  const handleTestSaved = async (id: string) => {
    setTestingId(id);
    try {
      const res = await apiFetch("/api/agency/api-settings/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = await res.json().catch(() => ({ status: "error", message: "Request failed" }));
      setTestResult((prev) => ({ ...prev, [id]: data }));
    } catch {
      setTestResult((prev) => ({ ...prev, [id]: { status: "error", message: "Network error" } }));
    } finally {
      setTestingId(null);
    }
  };

  const handleTestNew = async () => {
    if (!apiForm.apiKey.trim() || !apiForm.provider) return;
    setTestingNew(true);
    setTestNewResult(null);
    try {
      const res = await apiFetch("/api/agency/api-settings/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: apiForm.provider, apiKey: apiForm.apiKey, model: apiForm.model }),
      });
      const data = await res.json().catch(() => ({ status: "error", message: "Request failed" }));
      setTestNewResult(data);
    } catch {
      setTestNewResult({ status: "error", message: "Network error" });
    } finally {
      setTestingNew(false);
    }
  };

  const handleDeleteApiConfig = async (id: string) => {
    if (!confirm("Remove this API config? AI will use platform default for your partner account.")) return;
    const res = await apiFetch(`/api/agency/api-settings/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setApiError(messageFromApi(res.status, data?.error));
      return;
    }
    setApiConfigs((prev) => prev.filter((c) => c.id !== id));
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_#eef2ff_0%,_#f8fafc_40%,_#ffffff_100%)] p-6 md:p-8">
      <div className="max-w-4xl mx-auto">
      <div className="mb-6 rounded-3xl border border-indigo-100 bg-white/85 p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500 mt-1">Manage profile, security, API access, and workspace controls.</p>
      </div>
      <div className="mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px rounded-xl border border-slate-200 bg-slate-200 overflow-hidden">
        {hasPermission("clients.view") && (
          <a href="/dashboard/clients" className="bg-white p-3 hover:bg-slate-50 transition-colors">
            <p className="text-sm font-semibold text-slate-900">Brand Management</p>
            <p className="text-xs text-slate-500 mt-1">Manage all brands and operations.</p>
          </a>
        )}
        {hasPermission("creatives.view") && (
          <a href="/dashboard/library" className="bg-white p-3 hover:bg-slate-50 transition-colors">
            <p className="text-sm font-semibold text-slate-900">Media Library</p>
            <p className="text-xs text-slate-500 mt-1">Manage creative files and assets.</p>
          </a>
        )}
        {(hasPermission("team.invite") || hasPermission("team.manage_roles") || hasPermission("team.remove")) && (
          <a href="/dashboard/team" className="bg-white p-3 hover:bg-slate-50 transition-colors">
            <p className="text-sm font-semibold text-slate-900">Team Hub</p>
            <p className="text-xs text-slate-500 mt-1">Invite and manage partner users.</p>
          </a>
        )}
        {hasPermission("settings.billing") && (
          <a href="/dashboard/usage" className="bg-white p-3 hover:bg-slate-50 transition-colors">
            <p className="text-sm font-semibold text-slate-900">Credits & Plans</p>
            <p className="text-xs text-slate-500 mt-1">Track usage and manage subscriptions.</p>
          </a>
        )}
      </div>

      <div className="space-y-6">
        {needsPasswordSetup && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-sm text-amber-950">
            <p className="font-medium">Set a password for your account</p>
            <p className="mt-1 text-amber-900/90">
              You signed in with Google or GitHub. Adding a password lets you sign in with email if OAuth is unavailable.
            </p>
          </div>
        )}
        <section className="bg-white/95 rounded-2xl border border-slate-200 shadow-sm p-6 transition hover:shadow-md">
          <h2 className="text-lg font-semibold text-slate-900 mb-3">Profile</h2>
          <p className="text-sm text-slate-600 mb-4">
            {me?.email ?? "—"} · {me?.agencyRole?.replace("AGENCY_", "").replace("_", " ") ?? "—"}
          </p>
          <form onSubmit={handleProfileSubmit} className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Display name</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            {profileError && <p className="text-sm text-red-600">{profileError}</p>}
            {profileSuccess && <p className="text-sm text-green-600">Profile updated.</p>}
            <button type="submit" disabled={profileSaving} className="px-4 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-700 disabled:opacity-50 text-sm">
              {profileSaving ? "Saving..." : "Save name"}
            </button>
          </form>
        </section>

        <section className="bg-white/95 rounded-2xl border border-slate-200 shadow-sm p-6 transition hover:shadow-md">
          <h2 className="text-lg font-semibold text-slate-900 mb-3">
            {needsPasswordSetup ? "Set password" : "Change password"}
          </h2>
          <form onSubmit={handlePasswordSubmit} className="space-y-3">
            {!needsPasswordSetup && (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Current password</label>
                <PasswordInput
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="border-slate-300 focus:ring-blue-500 focus:border-blue-500"
                  required
                />
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">New password</label>
              <PasswordInput
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="border-slate-300 focus:ring-blue-500 focus:border-blue-500"
                minLength={8}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Confirm new password</label>
              <PasswordInput
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="border-slate-300 focus:ring-blue-500 focus:border-blue-500"
                minLength={8}
                required
              />
            </div>
            {passwordError && <p className="text-sm text-red-600">{passwordError}</p>}
            {passwordSuccess && <p className="text-sm text-green-600">Password updated.</p>}
            <button type="submit" disabled={passwordSaving} className="px-4 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-700 disabled:opacity-50 text-sm">
              {passwordSaving ? "Updating..." : needsPasswordSetup ? "Save password" : "Change password"}
            </button>
          </form>
        </section>

        {me?.agency && (
          <section className="bg-white/95 rounded-2xl border border-slate-200 shadow-sm p-6 transition hover:shadow-md">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold text-slate-900">Workspace</h2>
              {me.agency?.partnerType && me.agency.partnerType !== 'AGENCY' && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 font-medium capitalize">{me.agency.partnerType.toLowerCase()}</span>
              )}
            </div>
            <p className="text-sm font-medium text-slate-700">{me.agency?.name ?? ''}</p>
            <p className="text-sm text-slate-500 mb-4">{me.agency?.slug ?? ''}</p>
            {features && (
              <p className="text-xs text-slate-600 mb-3">
                Features enabled:{" "}
                {[
                  (features.own_api || features.api_access) && "API Access",
                  features.own_api && "Own API keys",
                  features.trend_intelligence && "Trend Intelligence",
                  features.ad_management && "Ad Management"
                ]
                  .filter(Boolean)
                  .join(", ") || "Standard plan features"}
              </p>
            )}
            <div className="flex flex-wrap gap-4 pt-4 border-t border-slate-100">
              <div>
                <span className="text-xs text-slate-500 uppercase tracking-wide">Plan</span>
                <p className="font-medium text-slate-900 capitalize">{me.agency?.plan ?? "free"}</p>
              </div>
              <div>
                <span className="text-xs text-slate-500 uppercase tracking-wide">Credits</span>
                <p className="font-medium text-slate-900">{me.agency?.creditExempt ? "Unlimited" : (me.agency?.credits ?? "—")}</p>
              </div>
              {me.agency?.creditExempt && (
                <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-1 rounded self-center">No credit limit</span>
              )}
              {me.agency?.partnerStatus && me.agency.partnerStatus !== 'active' && (
                <div>
                  <span className="text-xs text-slate-500 uppercase tracking-wide">Status</span>
                  <p className={`font-medium capitalize ${me.agency.partnerStatus === 'suspended' ? 'text-red-600' : me.agency.partnerStatus === 'pending' ? 'text-amber-600' : 'text-slate-900'}`}>{me.agency.partnerStatus}</p>
                </div>
              )}
            </div>
            <div className="mt-3">
              <a href="/dashboard/usage" className="text-xs text-indigo-600 hover:underline font-medium">Manage Credits &amp; Plans →</a>
            </div>
          </section>
        )}

        {(features?.own_api || features?.api_access) && (
          <section id="api-config" className="bg-white/95 rounded-2xl border border-slate-200 shadow-sm p-6 transition hover:shadow-md">
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-lg font-semibold text-slate-900">AI API Configuration</h2>
              <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-medium">BYOK Enabled</span>
            </div>
            <p className="text-sm text-slate-600 mb-5">
              Bring your own API keys to control AI costs and model selection. When configured, your keys are used instead of platform defaults.
            </p>

            {apiConfigs.length > 0 && (
              <div className="mb-6">
                <h3 className="text-sm font-semibold text-slate-800 mb-3">Active providers</h3>
                <div className="space-y-2">
                  {apiConfigs.map((c) => {
                    const tr = testResult[c.id];
                    return (
                      <div key={c.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                        <div className={`w-2 h-2 rounded-full shrink-0 ${c.isActive ? "bg-emerald-500" : "bg-slate-300"}`} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-800">{c.displayName}</p>
                          <p className="text-xs text-slate-500">{c.model} · Key: {c.apiKey || "****"}</p>
                        </div>
                        {tr && (
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                            tr.status === "ok" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"
                          }`}>
                            {tr.status === "ok" ? "Connected" : tr.message || "Error"}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleTestSaved(c.id)}
                          disabled={testingId === c.id}
                          className="text-xs text-indigo-600 hover:text-indigo-800 font-medium disabled:opacity-50"
                        >
                          {testingId === c.id ? "Testing..." : "Test"}
                        </button>
                        <button type="button" onClick={() => handleDeleteApiConfig(c.id)} className="text-xs text-red-500 hover:text-red-700 font-medium">
                          Remove
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {apiConfigs.length === 0 && (
              <div className="mb-5 p-4 bg-amber-50 border border-amber-200 rounded-xl">
                <p className="text-sm text-amber-800 font-medium">No custom API keys configured</p>
                <p className="text-xs text-amber-700 mt-1">AI features are using the platform default. Add a provider below to use your own keys.</p>
              </div>
            )}

            <div className="bg-slate-50 rounded-xl border border-slate-200 p-4">
              <h3 className="text-sm font-semibold text-slate-800 mb-3">Add or update provider</h3>
              <form onSubmit={handleSaveApiConfig} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Provider</label>
                    <select
                      value={apiForm.provider}
                      onChange={(e) => handleProviderChange(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                    >
                      {Object.entries(PROVIDERS).map(([k, v]) => (
                        <option key={k} value={k}>{v.displayName}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Model</label>
                    <select
                      value={apiForm.model}
                      onChange={(e) => setApiForm((f) => ({ ...f, model: e.target.value }))}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                    >
                      {(PROVIDERS[apiForm.provider]?.models ?? []).map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">API Key</label>
                  <PasswordInput
                    value={apiForm.apiKey}
                    onChange={(e) => { setApiForm((f) => ({ ...f, apiKey: e.target.value })); setTestNewResult(null); }}
                    placeholder={apiForm.provider === "google" ? "AIza..." : "sk-..."}
                    className="border-slate-300 text-sm font-mono"
                  />
                </div>
                {testNewResult && (
                  <div className={`p-2 rounded-lg text-xs font-medium ${
                    testNewResult.status === "ok"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-red-50 text-red-700 border border-red-200"
                  }`}>
                    {testNewResult.status === "ok" ? "Connection successful - key is valid" : `Connection failed: ${testNewResult.message || "Unknown error"}`}
                  </div>
                )}
                {apiError && <p className="text-sm text-red-600">{apiError}</p>}
                {apiSuccess && <p className="text-sm text-emerald-600">{apiSuccess}</p>}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleTestNew}
                    disabled={testingNew || !apiForm.apiKey.trim()}
                    className="px-4 py-2 border border-indigo-300 text-indigo-700 bg-indigo-50 rounded-lg hover:bg-indigo-100 disabled:opacity-50 text-sm font-medium"
                  >
                    {testingNew ? "Testing..." : "Test connection"}
                  </button>
                  <button type="submit" disabled={apiSaving || !apiForm.apiKey.trim()} className="px-4 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-700 disabled:opacity-50 text-sm font-medium">
                    {apiSaving ? "Saving..." : "Save provider"}
                  </button>
                </div>
              </form>
            </div>

            {apiUsage.length > 0 && (
              <div className="mt-6">
                <h3 className="text-sm font-semibold text-slate-800 mb-3">API Usage ({usageTotal.toLocaleString()} total calls)</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200">
                        <th className="text-left py-2 px-2 text-xs font-medium text-slate-500 uppercase">Month</th>
                        <th className="text-left py-2 px-2 text-xs font-medium text-slate-500 uppercase">Action</th>
                        <th className="text-right py-2 px-2 text-xs font-medium text-slate-500 uppercase">Calls</th>
                      </tr>
                    </thead>
                    <tbody>
                      {apiUsage.slice(0, 20).map((r, i) => (
                        <tr key={i} className="border-b border-slate-100">
                          <td className="py-1.5 px-2 text-slate-700">{r.month}</td>
                          <td className="py-1.5 px-2 text-slate-700 capitalize">{r.action.replace(/_/g, " ")}</td>
                          <td className="py-1.5 px-2 text-right font-mono text-slate-900">{r.count.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        )}

        <section className="bg-white/95 rounded-2xl border border-slate-200 shadow-sm p-6 transition hover:shadow-md">
          <h2 className="text-lg font-semibold text-slate-900 mb-3">Integrations</h2>
          <p className="text-sm text-slate-600 mb-2">
            Connect Facebook and Instagram (and more soon) from each brand&apos;s <strong>Connections</strong> tab to schedule and publish content.
          </p>
          <a href="/dashboard/clients" className="text-sm text-indigo-600 hover:underline font-medium">
            Go to brands →
          </a>
        </section>

        <section className="bg-white/95 rounded-2xl border border-slate-200 shadow-sm p-6 transition hover:shadow-md">
          <h2 className="text-lg font-semibold text-slate-900 mb-3">Data & privacy</h2>
          <p className="text-sm text-slate-600 mb-4">
            Download a copy of your data (GDPR right to export). Includes profile, partner info, Pulse Alerts, brand memberships, and content you created.
          </p>
          {exportError && <p className="text-sm text-red-600 mb-2">{exportError}</p>}
          <button
            type="button"
            disabled={exportLoading}
            onClick={async () => {
              setExportLoading(true);
              setExportError("");
              try {
                const res = await apiFetch("/api/auth/me/export", { method: "POST" });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                  setExportError((data.error as string) || "Export failed");
                  return;
                }
                const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `${exportSlug}-data-export-${Date.now()}.json`;
                a.click();
                URL.revokeObjectURL(url);
              } catch {
                setExportError("Export failed");
              } finally {
                setExportLoading(false);
              }
            }}
            className="px-4 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-700 disabled:opacity-50 text-sm"
          >
            {exportLoading ? "Exporting..." : "Export my data"}
          </button>

          <div className="mt-8 pt-6 border-t border-slate-200">
            <h3 className="text-sm font-semibold text-red-700 mb-2">Delete account</h3>
            <p className="text-sm text-slate-600 mb-3">
              Permanently delete your account and all associated data. This cannot be undone.
            </p>
            {!deleteConfirmOpen ? (
              <button
                type="button"
                onClick={() => setDeleteConfirmOpen(true)}
                className="px-4 py-2 text-sm border border-red-300 text-red-700 rounded-lg hover:bg-red-50"
              >
                Delete my account
              </button>
            ) : (
              <div className="space-y-2 max-w-sm">
                <label className="block text-sm font-medium text-slate-700">Enter your password to confirm</label>
                <PasswordInput
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Your password"
                  className="border-slate-300 text-sm"
                />
                <label className="block text-sm font-medium text-slate-700">Type &quot;delete&quot; to confirm</label>
                <input
                  type="text"
                  value={deleteConfirm}
                  onChange={(e) => setDeleteConfirm(e.target.value)}
                  placeholder="delete"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                {deleteError && <p className="text-sm text-red-600">{deleteError}</p>}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      if (deleteConfirm.toLowerCase() !== "delete" || !deletePassword) {
                        setDeleteError("Enter your password and type 'delete' to confirm");
                        return;
                      }
                      setDeleteLoading(true);
                      setDeleteError("");
                      try {
                        const res = await apiFetch("/api/auth/me/delete", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ password: deletePassword }),
                        });
                        const data = await res.json().catch(() => ({}));
                        if (!res.ok) {
                          setDeleteError((data.error as string) || "Deletion failed");
                          return;
                        }
                        window.location.href = "/api/auth/signout";
                      } catch {
                        setDeleteError("Deletion failed");
                      } finally {
                        setDeleteLoading(false);
                      }
                    }}
                    disabled={deleteLoading}
                    className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 text-sm"
                  >
                    {deleteLoading ? "Deleting..." : "Permanently delete"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteConfirmOpen(false);
                      setDeletePassword("");
                      setDeleteConfirm("");
                      setDeleteError("");
                    }}
                    className="px-4 py-2 border border-slate-300 rounded-lg text-sm hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
      </div>
      </div>
  );
}
