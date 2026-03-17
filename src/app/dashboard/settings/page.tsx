"use client";

import { useEffect, useState } from "react";
import { messageFromApi } from "@/lib/errors";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useDashboardFetch } from "../DashboardTokenProvider";

interface AgencyMe {
  email: string;
  name?: string;
  agency?: { id: string; name: string; slug: string; plan?: string; credits?: number | null; creditExempt?: boolean };
  agencyRole?: string;
  isPlatformAdmin?: boolean;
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

const PROVIDERS: Record<string, { displayName: string; defaultModel: string }> = {
  anthropic: { displayName: "Anthropic (Claude)", defaultModel: "claude-sonnet-4-20250514" },
  openai: { displayName: "OpenAI (GPT)", defaultModel: "gpt-4o-mini" },
};

export default function SettingsPage() {
  const apiFetch = useDashboardFetch();
  const [me, setMe] = useState<AgencyMe | null>(null);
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
  const [exportLoading, setExportLoading] = useState(false);
  const [exportError, setExportError] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  useEffect(() => {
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
  }, [apiFetch]);

  useEffect(() => {
    if (!features?.own_api) return;
    apiFetch("/api/agency/api-settings")
      .then((r) => (r.ok ? r.json() : []))
      .then((list: AgencyApiConfigItem[]) => setApiConfigs(Array.isArray(list) ? list : []))
      .catch(() => setApiConfigs([]));
  }, [features?.own_api, apiFetch]);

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
    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters");
      return;
    }
    setPasswordSaving(true);
    setPasswordError("");
    setPasswordSuccess(false);
    try {
      const res = await apiFetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPasswordError(messageFromApi(res.status, data.error));
        return;
      }
      setPasswordSuccess(true);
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
  };

  const handleSaveApiConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiForm.apiKey.trim()) {
      setApiError("API key is required");
      return;
    }
    setApiSaving(true);
    setApiError("");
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
    } finally {
      setApiSaving(false);
    }
  };

  const handleDeleteApiConfig = async (id: string) => {
    if (!confirm("Remove this API config? AI will use platform default for your partner account.")) return;
    await apiFetch(`/api/agency/api-settings/${id}`, { method: "DELETE" });
    setApiConfigs((prev) => prev.filter((c) => c.id !== id));
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_#eef2ff_0%,_#f8fafc_40%,_#ffffff_100%)] p-6 md:p-8">
      <div className="max-w-4xl mx-auto">
      <div className="mb-6 rounded-3xl border border-indigo-100 bg-white/85 p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500 mt-1">Manage profile, security, API access, and workspace controls.</p>
      </div>

      <div className="space-y-6">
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
          <h2 className="text-lg font-semibold text-slate-900 mb-3">Change password</h2>
          <form onSubmit={handlePasswordSubmit} className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Current password</label>
              <PasswordInput
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="border-slate-300 focus:ring-blue-500 focus:border-blue-500"
                required
              />
            </div>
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
              {passwordSaving ? "Updating..." : "Change password"}
            </button>
          </form>
        </section>

        {me?.agency && (
          <section className="bg-white/95 rounded-2xl border border-slate-200 shadow-sm p-6 transition hover:shadow-md">
            <h2 className="text-lg font-semibold text-slate-900 mb-3">Partner</h2>
            <p className="text-sm font-medium text-slate-700">{me.agency?.name ?? ''}</p>
            <p className="text-sm text-slate-500 mb-4">{me.agency?.slug ?? ''}</p>
            {features && (
              <p className="text-xs text-slate-600 mb-3">
                Your partner account has access to:{" "}
                {[features.own_api && "Own API keys", features.trend_intelligence && "Trend Intelligence", features.ad_management && "Ad Management"]
                  .filter(Boolean)
                  .join(", ") || "—"}
              </p>
            )}
            <div className="flex flex-wrap gap-4 pt-4 border-t border-slate-100">
              <div>
                <span className="text-xs text-slate-500 uppercase tracking-wide">Plan</span>
                <p className="font-medium text-slate-900">{me.agency?.plan ?? "free"}</p>
              </div>
              <div>
                <span className="text-xs text-slate-500 uppercase tracking-wide">Credits</span>
                <p className="font-medium text-slate-900">{me.agency?.creditExempt ? "Unlimited" : (me.agency?.credits ?? "—")}</p>
              </div>
              {me.agency?.creditExempt && (
                <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-1 rounded self-center">No credit limit</span>
              )}
            </div>
          </section>
        )}

        {features?.own_api && (
          <section className="bg-white/95 rounded-2xl border border-slate-200 shadow-sm p-6 transition hover:shadow-md">
            <h2 className="text-lg font-semibold text-slate-900 mb-3">AI API Configuration</h2>
            <p className="text-sm text-slate-600 mb-4">
              Use your own API keys to manage AI costs. If none are set, the platform default is used.
            </p>
            {apiConfigs.length === 0 ? (
              <p className="text-sm text-slate-500 mb-4">Using platform default API. Add a provider below to use your own key.</p>
            ) : (
              <ul className="space-y-2 mb-4">
                {apiConfigs.map((c) => (
                  <li key={c.id} className="flex items-center justify-between py-2 border-b border-slate-100">
                    <span className="text-sm font-medium text-slate-800">{c.displayName}</span>
                    <span className="text-xs text-slate-500">{c.model}</span>
                    <button type="button" onClick={() => handleDeleteApiConfig(c.id)} className="text-xs text-red-600 hover:underline">
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <form onSubmit={handleSaveApiConfig} className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Provider</label>
                <select
                  value={apiForm.provider}
                  onChange={(e) => handleProviderChange(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  {Object.entries(PROVIDERS).map(([k, v]) => (
                    <option key={k} value={k}>{v.displayName}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">API Key</label>
                <PasswordInput
                  value={apiForm.apiKey}
                  onChange={(e) => setApiForm((f) => ({ ...f, apiKey: e.target.value }))}
                  placeholder="sk-..."
                  className="border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Model</label>
                <input
                  type="text"
                  value={apiForm.model}
                  onChange={(e) => setApiForm((f) => ({ ...f, model: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              {apiError && <p className="text-sm text-red-600">{apiError}</p>}
              <button type="submit" disabled={apiSaving} className="px-4 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-700 disabled:opacity-50 text-sm">
                {apiSaving ? "Saving..." : "Save API config"}
              </button>
            </form>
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
                a.download = `sabuji-data-export-${Date.now()}.json`;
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
