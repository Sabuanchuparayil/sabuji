"use client";

import { useEffect, useState } from "react";
import { messageFromApi } from "@/lib/errors";

interface AgencyMe {
  email: string;
  name?: string;
  agency?: { id: string; name: string; slug: string; plan?: string; credits?: number | null; creditExempt?: boolean };
  agencyRole?: string;
  isPlatformAdmin?: boolean;
}

export default function SettingsPage() {
  const [me, setMe] = useState<AgencyMe | null>(null);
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

  useEffect(() => {
    fetch("/api/agency/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        setMe(data);
        if (data?.name != null) setEditName(data.name);
      })
      .catch(() => setMe(null));
  }, []);

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileError("");
    setProfileSuccess(false);
    try {
      const res = await fetch("/api/auth/profile", {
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
      const res = await fetch("/api/auth/profile", {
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

  return (
    <div className="p-6 max-w-2xl">
      <h1 className="text-2xl font-bold text-slate-900 mb-6">Settings</h1>

      <div className="space-y-6">
        <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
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

        <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-3">Change password</h2>
          <form onSubmit={handlePasswordSubmit} className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Current password</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">New password</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                minLength={8}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Confirm new password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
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
          <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-3">Agency</h2>
            <p className="text-sm font-medium text-slate-700">{me.agency.name}</p>
            <p className="text-sm text-slate-500 mb-4">{me.agency.slug}</p>
            <div className="flex flex-wrap gap-4 pt-4 border-t border-slate-100">
              <div>
                <span className="text-xs text-slate-500 uppercase tracking-wide">Plan</span>
                <p className="font-medium text-slate-900">{me.agency.plan ?? "free"}</p>
              </div>
              <div>
                <span className="text-xs text-slate-500 uppercase tracking-wide">Credits</span>
                <p className="font-medium text-slate-900">{me.agency.creditExempt ? "Unlimited" : (me.agency.credits ?? "—")}</p>
              </div>
              {me.agency.creditExempt && (
                <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-1 rounded self-center">No credit limit</span>
              )}
            </div>
          </section>
        )}

        <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-3">Integrations</h2>
          <p className="text-sm text-slate-600">
            Connect Facebook, Instagram, Twitter, TikTok, and Google from the client detail page.
          </p>
        </section>
      </div>
    </div>
  );
}
