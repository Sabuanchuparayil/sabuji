"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { messageFromApi } from "@/lib/errors";
import { validatePassword, PASSWORD_REQUIREMENTS_SUMMARY } from "@/lib/passwordValidation";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { TrashSettingsSection } from "@/components/dashboard/TrashSettingsSection";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { useDashboardFetch } from "../DashboardTokenProvider";
import { useWhiteLabel } from "@/components/providers/WhiteLabelProvider";
import { useConfirm } from "@/hooks/use-confirm";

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
  anthropic: { displayName: "Anthropic (Claude)", defaultModel: "claude-sonnet-4-6", models: ["claude-sonnet-4-6", "claude-3-5-haiku-20241022", "claude-3-opus-20240229"] },
  openai: { displayName: "OpenAI (GPT)", defaultModel: "gpt-4o-mini", models: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo"] },
  google: {
    displayName: "Google (Gemini)",
    defaultModel: "gemini-2.5-flash",
    models: ["gemini-2.5-flash", "gemini-2.5-pro"],
  },
  groq: { displayName: "Groq", defaultModel: "llama-3.3-70b-versatile", models: ["llama-3.3-70b-versatile", "mixtral-8x7b-32768"] },
  deepseek: { displayName: "DeepSeek", defaultModel: "deepseek-chat", models: ["deepseek-chat", "deepseek-reasoner"] },
};

export default function SettingsPage() {
  const searchParams = useSearchParams();
  const { requestConfirm, dialog } = useConfirm();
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
  const [apiForm, setApiForm] = useState({ provider: "anthropic", displayName: "Anthropic (Claude)", apiKey: "", model: "claude-sonnet-4-6", isActive: true, maxTokens: 4000 });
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
  const [singleClientId, setSingleClientId] = useState<string | null>(null);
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
      .then((data) => setFeatures(data ?? { own_api: false, trend_intelligence: false, ad_management: false }))
      .catch(() => setFeatures(null));
    apiFetch("/api/clients?limit=2")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const items = data?.items ?? data;
        if (Array.isArray(items) && items.length === 1 && items[0]?.id) {
          setSingleClientId(items[0].id);
        }
      })
      .catch(() => {});
  }, [apiFetch]);

  useEffect(() => {
    if (!features?.own_api) return;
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
  }, [features?.own_api, apiFetch]);

  useEffect(() => {
    if (searchParams.get("tab") !== "api-keys") return;
    const scroll = () =>
      document.getElementById("settings-api-config")?.scrollIntoView({ behavior: "smooth", block: "start" });
    scroll();
    requestAnimationFrame(scroll);
  }, [searchParams]);

  useEffect(() => {
    if (searchParams.get("tab") !== "trash") return;
    const scroll = () =>
      document.getElementById("settings-trash")?.scrollIntoView({ behavior: "smooth", block: "start" });
    scroll();
    requestAnimationFrame(scroll);
  }, [searchParams]);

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
    const ok = await requestConfirm({
      title: "Remove API configuration",
      description: "Remove this API config? AI will use platform default for your partner account.",
      confirmLabel: "Remove",
      confirmVariant: "destructive",
    });
    if (!ok) return;
    const res = await apiFetch(`/api/agency/api-settings/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setApiError(messageFromApi(res.status, data?.error));
      return;
    }
    setApiConfigs((prev) => prev.filter((c) => c.id !== id));
  };

  const SETTINGS_SECTIONS = [
    { id: 'profile', label: 'Profile' },
    { id: 'security', label: 'Security' },
    ...(me?.agency ? [{ id: 'workspace', label: 'Workspace' }] : []),
    ...(features?.own_api ? [{ id: 'api-config', label: 'API Keys' }] : []),
    { id: 'integrations', label: 'Integrations' },
    ...(hasPermission("clients.edit") ? [{ id: 'trash', label: 'Trash' }] : []),
    { id: 'data-privacy', label: 'Data & Privacy' },
  ];

  const scrollToSection = (id: string) => {
    const el = document.getElementById(`settings-${id}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-dashboard-gradient p-6 md:p-8">
      <div className="max-w-4xl mx-auto">
      <Breadcrumb items={[{ label: "Dashboard", href: "/dashboard" }, { label: "Settings" }]} />
      <div className="mb-6 mt-3 rounded-3xl border border-indigo-100 dark:border-indigo-900/40 bg-white/85 dark:bg-slate-900/80 p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Manage profile, security, API access, and workspace controls.</p>
        <div className="flex flex-wrap gap-1.5 mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          {SETTINGS_SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => scrollToSection(s.id)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors border border-slate-200 dark:border-slate-600 hover:border-indigo-200 dark:hover:border-indigo-500/40"
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>
      <div className="mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-px rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-200 dark:bg-slate-700 overflow-hidden">
        {hasPermission("clients.view") && (
          <a href="/dashboard/clients" className="bg-white dark:bg-slate-900 p-3 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Brand Management</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Manage all brands and operations.</p>
          </a>
        )}
        {hasPermission("clients.edit") && (
          <a
            href={singleClientId ? `/dashboard/${singleClientId}/brand-blueprint` : "/dashboard/clients"}
            className="bg-white dark:bg-slate-900 p-3 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Brand Blueprint</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Configure visual identity and content presets per brand.</p>
          </a>
        )}
        {hasPermission("creatives.view") && (
          <a href="/dashboard/library" className="bg-white dark:bg-slate-900 p-3 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Media Library</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Manage creative files and assets.</p>
          </a>
        )}
        {(hasPermission("team.invite") || hasPermission("team.manage_roles") || hasPermission("team.remove")) && (
          <a href="/dashboard/team" className="bg-white dark:bg-slate-900 p-3 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Team Hub</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Invite and manage partner users.</p>
          </a>
        )}
        {hasPermission("settings.billing") && (
          <a href="/dashboard/usage" className="bg-white dark:bg-slate-900 p-3 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Credits & Plans</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Track usage and manage subscriptions.</p>
          </a>
        )}
      </div>

      <div className="space-y-6">
        {needsPasswordSetup && (
          <div className="rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/90 dark:bg-amber-950/40 p-4 text-sm text-amber-950 dark:text-amber-100">
            <p className="font-medium">Set a password for your account</p>
            <p className="mt-1 text-amber-900/90 dark:text-amber-200/90">
              You signed in with Google, Facebook, or GitHub. Adding a password lets you sign in with email if OAuth is unavailable.
            </p>
          </div>
        )}
        <section id="settings-profile" className="bg-white/95 dark:bg-slate-900/95 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6 transition hover:shadow-md scroll-mt-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-3">Profile</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
            {me?.email ?? "—"} · {me?.agencyRole?.replace("AGENCY_", "").replace("_", " ") ?? "—"}
          </p>
          <form onSubmit={handleProfileSubmit} className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Display name</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-blue-500 dark:focus:border-blue-400"
              />
            </div>
            {profileError && <p className="text-sm text-red-600">{profileError}</p>}
            {profileSuccess && <p className="text-sm text-green-600">Profile updated.</p>}
            <button type="submit" disabled={profileSaving} className="px-4 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 disabled:opacity-50 text-sm">
              {profileSaving ? "Saving..." : "Save name"}
            </button>
          </form>
        </section>

        <section id="settings-security" className="bg-white/95 dark:bg-slate-900/95 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6 transition hover:shadow-md scroll-mt-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-3">
            {needsPasswordSetup ? "Set password" : "Change password"}
          </h2>
          <form onSubmit={handlePasswordSubmit} className="space-y-3">
            {!needsPasswordSetup && (
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Current password</label>
                <PasswordInput
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="border-slate-300 dark:border-slate-600 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-blue-500 dark:focus:border-blue-400 dark:bg-slate-800 dark:text-slate-100"
                  required
                />
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">New password</label>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-1.5">{PASSWORD_REQUIREMENTS_SUMMARY}</p>
              <PasswordInput
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="border-slate-300 dark:border-slate-600 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-blue-500 dark:focus:border-blue-400 dark:bg-slate-800 dark:text-slate-100"
                minLength={8}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Confirm new password</label>
              <PasswordInput
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="border-slate-300 dark:border-slate-600 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-blue-500 dark:focus:border-blue-400 dark:bg-slate-800 dark:text-slate-100"
                minLength={8}
                required
              />
            </div>
            {passwordError && <p className="text-sm text-red-600">{passwordError}</p>}
            {passwordSuccess && <p className="text-sm text-green-600">Password updated.</p>}
            <button type="submit" disabled={passwordSaving} className="px-4 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 disabled:opacity-50 text-sm">
              {passwordSaving ? "Updating..." : needsPasswordSetup ? "Save password" : "Change password"}
            </button>
          </form>
        </section>

        {me?.agency && (
          <section id="settings-workspace" className="bg-white/95 dark:bg-slate-900/95 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6 transition hover:shadow-md scroll-mt-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Workspace</h2>
              {me.agency?.partnerType && me.agency.partnerType !== 'AGENCY' && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 font-medium capitalize">{me.agency.partnerType.toLowerCase()}</span>
              )}
            </div>
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">{me.agency?.name ?? ''}</p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">{me.agency?.slug ?? ''}</p>
            {features && (
              <p className="text-xs text-slate-600 dark:text-slate-400 mb-3">
                Features enabled:{" "}
                {[
                  features.own_api && "Own API Keys",
                  features.trend_intelligence && "Trend Intelligence",
                  features.ad_management && "Ad Management"
                ]
                  .filter(Boolean)
                  .join(", ") || "Standard plan features"}
              </p>
            )}
            <div className="flex flex-wrap gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wide">Plan</span>
                <p className="font-medium text-slate-900 dark:text-slate-100 capitalize">{me.agency?.plan ?? "launch"}</p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wide">Credits</span>
                <p className="font-medium text-slate-900 dark:text-slate-100">{me.agency?.creditExempt ? "Unlimited" : (me.agency?.credits ?? "—")}</p>
              </div>
              {me.agency?.creditExempt && (
                <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-1 rounded self-center">No credit limit</span>
              )}
              {me.agency?.partnerStatus && me.agency.partnerStatus !== 'active' && (
                <div>
                  <span className="text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wide">Status</span>
                  <p className={`font-medium capitalize ${me.agency.partnerStatus === 'suspended' ? 'text-red-600' : me.agency.partnerStatus === 'pending' ? 'text-amber-600' : 'text-slate-900 dark:text-slate-100'}`}>{me.agency.partnerStatus}</p>
                </div>
              )}
            </div>
            <div className="mt-3">
              <a href="/dashboard/usage" className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-medium">Manage Credits &amp; Plans →</a>
            </div>
          </section>
        )}

        {features?.own_api && (
          <section id="settings-api-config" className="bg-white/95 dark:bg-slate-900/95 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6 transition hover:shadow-md scroll-mt-6">
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">AI API Configuration</h2>
              <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-medium">BYOK Enabled</span>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
              Bring your own API keys to control AI costs and model selection.
              {apiConfigs.length > 0
                ? ` You have ${apiConfigs.length} provider${apiConfigs.length > 1 ? "s" : ""} configured.`
                : " No custom API keys configured — using platform defaults."}
            </p>
            <Link
              href="/dashboard/settings?tab=api-keys"
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 text-sm font-medium"
            >
              Manage API keys
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" /></svg>
            </Link>
          </section>
        )}

        <section id="settings-integrations" className="bg-white/95 dark:bg-slate-900/95 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6 transition hover:shadow-md scroll-mt-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-3">Integrations</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-2">
            Connect Facebook and Instagram (and more soon) from each brand&apos;s <strong>Connections</strong> tab to schedule and publish content.
          </p>
          <a href="/dashboard/clients" className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline font-medium">
            Go to brands →
          </a>
        </section>

        {hasPermission("clients.edit") && <TrashSettingsSection canEditClients />}

        <section id="settings-data-privacy" className="bg-white/95 dark:bg-slate-900/95 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6 transition hover:shadow-md scroll-mt-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-3">Data & privacy</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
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
            className="px-4 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 disabled:opacity-50 text-sm"
          >
            {exportLoading ? "Exporting..." : "Export my data"}
          </button>

          <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-700">
            <h3 className="text-sm font-semibold text-red-700 dark:text-red-400 mb-2">Delete account</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-3">
              Permanently delete your account and all associated data. This cannot be undone.
            </p>
            {!deleteConfirmOpen ? (
              <button
                type="button"
                onClick={() => setDeleteConfirmOpen(true)}
                className="px-4 py-2 text-sm border border-red-300 dark:border-red-800 text-red-700 dark:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40"
              >
                Delete my account
              </button>
            ) : (
              <div className="space-y-2 max-w-sm">
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Enter your password to confirm</label>
                <PasswordInput
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Your password"
                  className="border-slate-300 dark:border-slate-600 text-sm dark:bg-slate-800 dark:text-slate-100"
                />
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Type &quot;delete&quot; to confirm</label>
                <input
                  type="text"
                  value={deleteConfirm}
                  onChange={(e) => setDeleteConfirm(e.target.value)}
                  placeholder="delete"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 dark:text-slate-100"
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
                    className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm hover:bg-slate-50 dark:hover:bg-slate-800 dark:text-slate-200"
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
      {dialog}
      </div>
  );
}
