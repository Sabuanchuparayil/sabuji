"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useDashboardFetch } from "../DashboardTokenProvider";
import { useFeatures } from "../FeaturesProvider";
import { toast } from "sonner";

type Step = "brand-info" | "connect-socials" | "done";
type AgencyStep = "workspace" | "invite-team" | "add-client" | "done";

export default function WelcomePage() {
  const features = useFeatures();
  const isBusinessMode = features.agencyMode === "BUSINESS";

  if (!features.loaded) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <p className="text-slate-500">Loading...</p>
      </div>
    );
  }

  return isBusinessMode ? <BusinessWizard /> : <AgencyWizard />;
}

function BusinessWizard() {
  const apiFetch = useDashboardFetch();
  const router = useRouter();
  const [step, setStep] = useState<Step>("brand-info");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    businessName: "",
    industry: "",
    websiteUrl: "",
    businessDescription: "",
  });

  const handleBrandSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.businessName.trim() || !form.industry.trim()) return;
    setSaving(true);
    try {
      const res = await apiFetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: form.businessName.trim(),
          industry: form.industry.trim(),
          websiteUrl: form.websiteUrl.trim() || undefined,
          businessDescription: form.businessDescription.trim() || undefined,
        }),
      });
      if (res.ok) {
        setStep("connect-socials");
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || "Failed to create brand profile");
      }
    } catch {
      toast.error("Request failed");
    } finally {
      setSaving(false);
    }
  };

  const handleFinish = () => {
    router.push("/dashboard");
  };

  return (
    <div className="max-w-xl mx-auto py-12 px-4">
      <div className="text-center mb-8">
        <h1 className="text-2xl font-bold text-slate-900 mb-2">Welcome to Sabuji</h1>
        <p className="text-slate-500">Let&apos;s set up your brand in just a few steps.</p>
      </div>

      <div className="flex items-center justify-center gap-2 mb-10">
        {(["brand-info", "connect-socials", "done"] as Step[]).map((s, i) => (
          <div key={s} className="flex items-center gap-2">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                step === s
                  ? "bg-indigo-600 text-white ring-4 ring-indigo-100"
                  : i < ["brand-info", "connect-socials", "done"].indexOf(step)
                    ? "bg-emerald-500 text-white"
                    : "bg-slate-200 text-slate-400"
              }`}
            >
              {i + 1}
            </div>
            {i < 2 && <div className="w-12 h-px bg-slate-200" />}
          </div>
        ))}
      </div>

      {step === "brand-info" && (
        <form onSubmit={handleBrandSubmit} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 space-y-5">
          <h2 className="text-lg font-semibold text-slate-900">Tell us about your business</h2>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="biz-name">Business name *</label>
            <input
              id="biz-name"
              value={form.businessName}
              onChange={(e) => setForm((f) => ({ ...f, businessName: e.target.value }))}
              placeholder="e.g. Sunrise Bakery"
              className="border border-slate-300 rounded-lg px-3 py-2.5 w-full text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="biz-industry">Industry *</label>
            <select
              id="biz-industry"
              value={form.industry}
              onChange={(e) => setForm((f) => ({ ...f, industry: e.target.value }))}
              className="border border-slate-300 rounded-lg px-3 py-2.5 w-full text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              required
            >
              <option value="">Select an industry</option>
              {INDUSTRIES.map((ind) => (
                <option key={ind} value={ind}>{ind}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="biz-url">Website URL</label>
            <input
              id="biz-url"
              type="url"
              value={form.websiteUrl}
              onChange={(e) => setForm((f) => ({ ...f, websiteUrl: e.target.value }))}
              placeholder="https://www.yourwebsite.com"
              className="border border-slate-300 rounded-lg px-3 py-2.5 w-full text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="biz-desc">Brief description</label>
            <textarea
              id="biz-desc"
              value={form.businessDescription}
              onChange={(e) => setForm((f) => ({ ...f, businessDescription: e.target.value }))}
              placeholder="What does your business do?"
              rows={3}
              className="border border-slate-300 rounded-lg px-3 py-2.5 w-full text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none resize-none"
            />
          </div>
          <button
            type="submit"
            disabled={saving || !form.businessName.trim() || !form.industry.trim()}
            className="w-full py-3 bg-indigo-600 text-white rounded-lg font-semibold text-sm hover:bg-indigo-700 disabled:opacity-50 transition"
          >
            {saving ? "Creating brand..." : "Continue"}
          </button>
        </form>
      )}

      {step === "connect-socials" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 space-y-5">
          <h2 className="text-lg font-semibold text-slate-900">Connect your social accounts</h2>
          <p className="text-sm text-slate-500">
            Connect your social media accounts so Sabuji can analyze your presence and generate content.
            You can always do this later from the Channels page.
          </p>
          <div className="grid grid-cols-2 gap-3">
            {SOCIAL_PLATFORMS.map((platform) => (
              <button
                key={platform.id}
                type="button"
                className="flex items-center gap-3 px-4 py-3 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50 transition text-left"
                onClick={() => toast.info(`${platform.name} connection will be available from the Channels page after setup.`)}
              >
                <span className="text-2xl">{platform.icon}</span>
                <span className="text-sm font-medium text-slate-700">{platform.name}</span>
              </button>
            ))}
          </div>
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={handleFinish}
              className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-lg font-semibold text-sm hover:bg-slate-200 transition"
            >
              Skip for now
            </button>
            <button
              type="button"
              onClick={handleFinish}
              className="flex-1 py-3 bg-indigo-600 text-white rounded-lg font-semibold text-sm hover:bg-indigo-700 transition"
            >
              Go to dashboard
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function AgencyWizard() {
  const apiFetch = useDashboardFetch();
  const router = useRouter();
  const [step, setStep] = useState<AgencyStep>("workspace");
  const [saving, setSaving] = useState(false);
  const [agencyName, setAgencyName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [invites, setInvites] = useState<string[]>([]);

  const handleWorkspaceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agencyName.trim()) return;
    setSaving(true);
    try {
      const res = await apiFetch("/api/agency/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: agencyName.trim() }),
      });
      if (res.ok) {
        setStep("invite-team");
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || "Failed to update workspace");
      }
    } catch {
      toast.error("Request failed");
    } finally {
      setSaving(false);
    }
  };

  const addInvite = () => {
    const email = inviteEmail.trim().toLowerCase();
    if (email && !invites.includes(email)) {
      setInvites((prev) => [...prev, email]);
      setInviteEmail("");
    }
  };

  const removeInvite = (email: string) => {
    setInvites((prev) => prev.filter((e) => e !== email));
  };

  const handleInvitesSubmit = async () => {
    if (invites.length === 0) {
      setStep("add-client");
      return;
    }
    setSaving(true);
    try {
      for (const email of invites) {
        await apiFetch("/api/agency/invites", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, agencyRole: "AGENCY_EDITOR" }),
        });
      }
      toast.success(`${invites.length} invitation(s) sent`);
      setStep("add-client");
    } catch {
      toast.error("Some invitations may have failed");
      setStep("add-client");
    } finally {
      setSaving(false);
    }
  };

  const handleFinish = () => {
    router.push("/dashboard");
  };

  return (
    <div className="max-w-xl mx-auto py-12 px-4">
      <div className="text-center mb-8">
        <h1 className="text-2xl font-bold text-slate-900 mb-2">Set up your agency</h1>
        <p className="text-slate-500">Configure your workspace and start managing clients.</p>
      </div>

      <div className="flex items-center justify-center gap-2 mb-10">
        {(["workspace", "invite-team", "add-client", "done"] as AgencyStep[]).map((s, i) => (
          <div key={s} className="flex items-center gap-2">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                step === s
                  ? "bg-indigo-600 text-white ring-4 ring-indigo-100"
                  : i < ["workspace", "invite-team", "add-client", "done"].indexOf(step)
                    ? "bg-emerald-500 text-white"
                    : "bg-slate-200 text-slate-400"
              }`}
            >
              {i + 1}
            </div>
            {i < 3 && <div className="w-10 h-px bg-slate-200" />}
          </div>
        ))}
      </div>

      {step === "workspace" && (
        <form onSubmit={handleWorkspaceSubmit} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 space-y-5">
          <h2 className="text-lg font-semibold text-slate-900">Name your workspace</h2>
          <p className="text-sm text-slate-500">This is how your agency will appear to your team and clients.</p>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="agency-name">Agency name *</label>
            <input
              id="agency-name"
              value={agencyName}
              onChange={(e) => setAgencyName(e.target.value)}
              placeholder="e.g. Digital Spark Agency"
              className="border border-slate-300 rounded-lg px-3 py-2.5 w-full text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              required
            />
          </div>
          <button
            type="submit"
            disabled={saving || !agencyName.trim()}
            className="w-full py-3 bg-indigo-600 text-white rounded-lg font-semibold text-sm hover:bg-indigo-700 disabled:opacity-50 transition"
          >
            {saving ? "Saving..." : "Continue"}
          </button>
        </form>
      )}

      {step === "invite-team" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 space-y-5">
          <h2 className="text-lg font-semibold text-slate-900">Invite your team</h2>
          <p className="text-sm text-slate-500">Add team members who will help manage your clients. You can always invite more later.</p>
          <div className="flex gap-2">
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addInvite())}
              placeholder="team@yourcompany.com"
              className="flex-1 border border-slate-300 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
            />
            <button
              type="button"
              onClick={addInvite}
              disabled={!inviteEmail.trim()}
              className="px-4 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition"
            >
              Add
            </button>
          </div>
          {invites.length > 0 && (
            <div className="space-y-2">
              {invites.map((email) => (
                <div key={email} className="flex items-center justify-between px-3 py-2 bg-slate-50 rounded-lg">
                  <span className="text-sm text-slate-700">{email}</span>
                  <button type="button" onClick={() => removeInvite(email)} className="text-xs text-red-500 hover:text-red-700">Remove</button>
                </div>
              ))}
            </div>
          )}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() => setStep("add-client")}
              className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-lg font-semibold text-sm hover:bg-slate-200 transition"
            >
              Skip
            </button>
            <button
              type="button"
              onClick={handleInvitesSubmit}
              disabled={saving}
              className="flex-1 py-3 bg-indigo-600 text-white rounded-lg font-semibold text-sm hover:bg-indigo-700 disabled:opacity-50 transition"
            >
              {saving ? "Sending..." : invites.length > 0 ? `Send ${invites.length} invite(s)` : "Continue"}
            </button>
          </div>
        </div>
      )}

      {step === "add-client" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 space-y-5">
          <h2 className="text-lg font-semibold text-slate-900">Add your first client</h2>
          <p className="text-sm text-slate-500">
            You can add a client now or do this later from the dashboard.
          </p>
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={handleFinish}
              className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-lg font-semibold text-sm hover:bg-slate-200 transition"
            >
              Skip, go to dashboard
            </button>
            <button
              type="button"
              onClick={() => router.push("/dashboard/clients/new")}
              className="flex-1 py-3 bg-indigo-600 text-white rounded-lg font-semibold text-sm hover:bg-indigo-700 transition"
            >
              Add a client
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const INDUSTRIES = [
  "Restaurant & Food",
  "Retail & E-commerce",
  "Health & Wellness",
  "Beauty & Cosmetics",
  "Real Estate",
  "Professional Services",
  "Education",
  "Technology",
  "Entertainment",
  "Travel & Hospitality",
  "Automotive",
  "Fashion & Apparel",
  "Home Services",
  "Fitness & Sports",
  "Finance & Insurance",
  "Non-profit",
  "Other",
];

const SOCIAL_PLATFORMS = [
  { id: "instagram", name: "Instagram", icon: "📸" },
  { id: "facebook", name: "Facebook", icon: "📘" },
  { id: "tiktok", name: "TikTok", icon: "🎵" },
  { id: "linkedin", name: "LinkedIn", icon: "💼" },
  { id: "x", name: "X (Twitter)", icon: "🐦" },
  { id: "youtube", name: "YouTube", icon: "🎬" },
];
