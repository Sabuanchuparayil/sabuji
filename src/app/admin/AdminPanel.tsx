"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { notify } from "@/lib/notify";
import { messageFromApi } from "@/lib/errors";
import { useConfirm } from "@/hooks/use-confirm";
import { planDisplayName } from "@/lib/plan-names";

interface Agency {
  id: string;
  name: string;
  slug: string;
  plan: string;
  credits: number | null;
  creditExempt?: boolean;
  suspended?: boolean;
  clientPortalAddOn?: boolean;
  videoGenerationAddOn?: boolean;
  clientPortalGrandfathered?: boolean;
  logoUrl?: string | null;
  createdAt?: string;
  partnerType?: string;
  partnerStatus?: string;
  commissionPercent?: number | null;
  commissionModel?: string | null;
  pulseBadgeEnabled?: boolean;
  _count: { users: number; clients: number };
}

type Tab = "overview" | "create";

export default function AdminPanel({ token }: { token: string }) {
  const { requestConfirm, dialog } = useConfirm();
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>("overview");

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [adminEmail, setAdminEmail] = useState("");
  const [adminName, setAdminName] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [initialCredits, setInitialCredits] = useState("0");
  const [initialPlan, setInitialPlan] = useState("free");

  const [inviteAgencyId, setInviteAgencyId] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("AGENCY_SUPER_ADMIN");
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);

  const [agencyUsers, setAgencyUsers] = useState<{ id: string; email: string; name: string; agencyRole: string }[]>([]);
  const [createUserEmail, setCreateUserEmail] = useState("");
  const [createUserName, setCreateUserName] = useState("");
  const [createUserPassword, setCreateUserPassword] = useState("");
  const [createUserRole, setCreateUserRole] = useState("AGENCY_EDITOR");
  const [creatingUser, setCreatingUser] = useState(false);
  const [resetPasswordUserId, setResetPasswordUserId] = useState<string | null>(null);
  const [resetPasswordNew, setResetPasswordNew] = useState("");
  const [resettingPassword, setResettingPassword] = useState(false);

  const [expandedAgencyId, setExpandedAgencyId] = useState<string | null>(null);
  const [editCredits, setEditCredits] = useState<string>("");
  const [editPlan, setEditPlan] = useState("");
  const [editCreditExempt, setEditCreditExempt] = useState(false);
  const [editClientPortalAddOn, setEditClientPortalAddOn] = useState(false);
  const [editVideoGenerationAddOn, setEditVideoGenerationAddOn] = useState(false);
  const [editSuspended, setEditSuspended] = useState(false);
  const [editFeatures, setEditFeatures] = useState<{
    own_api: boolean;
    trend_intelligence: boolean;
    ad_management: boolean;
    social_listening: boolean;
  }>({
    own_api: false,
    trend_intelligence: false,
    ad_management: false,
    social_listening: false,
  });
  const [editPulseBadgeEnabled, setEditPulseBadgeEnabled] = useState(false);
  const [editPlanOverride, setEditPlanOverride] = useState<{ maxClients: string; maxContentPerMonth: string } | null>(null);
  const [planOverrideSaving, setPlanOverrideSaving] = useState(false);
  const [saving, setSaving] = useState(false);

  const [editPartnerType, setEditPartnerType] = useState("AGENCY");
  const [editCommissionModel, setEditCommissionModel] = useState("");
  const [editCommissionPercent, setEditCommissionPercent] = useState("");
  const [editPartnerStatus, setEditPartnerStatus] = useState("active");
  const [savingPartner, setSavingPartner] = useState(false);

  const [search, setSearch] = useState("");

  const router = useRouter();

  const apiFetch = useCallback(
    async (path: string, opts?: RequestInit) => {
      if (!token) {
        return new Response(JSON.stringify({ error: "No token available" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      const headers: Record<string, string> = {
        Authorization: `Bearer ${token}`,
        ...(opts?.headers as Record<string, string> | undefined),
      };
      if (opts?.body) headers["Content-Type"] = "application/json";
      return fetch(path, { ...opts, headers, credentials: "include" });
    },
    [token]
  );

  useEffect(() => {
    fetchAgencies();
  }, [token]);

  const fetchAgencies = async () => {
    try {
      const res = await apiFetch("/api/admin/agencies");
      if (res.status === 401) {
        router.push("/auth/login");
        return;
      }
      if (res.status === 403) {
        router.push("/dashboard");
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg =
          typeof data.error === "string" && data.error.trim()
            ? data.error
            : `Could not load partners (HTTP ${res.status}).`;
        notify.error(msg);
        return;
      }
      setAgencies(Array.isArray(data) ? data : data.items ?? []);
    } catch (e) {
      console.error(e);
      notify.error("Could not load partners. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const generateSlug = useCallback((value: string) => {
    return value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-");
  }, []);

  const handleNameChange = (value: string) => {
    setName(value);
    if (!slugTouched) {
      setSlug(generateSlug(value));
    }
  };

  const handleSlugChange = (value: string) => {
    setSlugTouched(true);
    setSlug(generateSlug(value));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !slug.trim()) return;
    if (adminEmail.trim() && (!adminPassword || adminPassword.length < 8)) {
      notify.error("If you provide admin email, a password (min 8 characters) is required.");
      return;
    }
    setCreating(true);
    try {
      const res = await apiFetch("/api/admin/agencies", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          slug: slug.trim(),
          plan: initialPlan.trim() || "starter",
          credits: parseInt(initialCredits, 10) || 0,
          adminEmail: adminEmail.trim() || undefined,
          adminName: adminName.trim() || undefined,
          adminPassword: adminPassword || undefined,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, data?.error));
        return;
      }
      const created = await res.json().catch(() => ({}));
      if (created && typeof created === "object" && "adminWarning" in created && created.adminWarning) {
        notify.warning(String(created.adminWarning));
      }
      setName("");
      setSlug("");
      setSlugTouched(false);
      setAdminEmail("");
      setAdminName("");
      setAdminPassword("");
      setInitialCredits("0");
      setInitialPlan("free");
      setActiveTab("overview");
      fetchAgencies();
    } catch {
      notify.error("Request failed");
    } finally {
      setCreating(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expandedAgencyId || !createUserEmail.trim() || !createUserPassword) return;
    setCreatingUser(true);
    try {
      const res = await apiFetch(`/api/admin/agencies/${expandedAgencyId}/users`, {
        method: "POST",
        body: JSON.stringify({
          email: createUserEmail.trim(),
          name: createUserName.trim() || undefined,
          password: createUserPassword,
          agencyRole: createUserRole,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, data?.error));
        return;
      }
      setCreateUserEmail("");
      setCreateUserName("");
      setCreateUserPassword("");
      const data = await res.json().catch(() => []);
      setAgencyUsers(Array.isArray(data) ? data : []);
      fetchAgencies();
    } catch {
      notify.error("Request failed");
    } finally {
      setCreatingUser(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPasswordUserId || !resetPasswordNew) return;
    setResettingPassword(true);
    try {
      const res = await apiFetch(`/api/admin/users/${resetPasswordUserId}/set-password`, {
        method: "POST",
        body: JSON.stringify({ newPassword: resetPasswordNew }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, data?.error));
        return;
      }
      setResetPasswordUserId(null);
      setResetPasswordNew("");
    } catch {
      notify.error("Request failed");
    } finally {
      setResettingPassword(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteAgencyId || !inviteEmail.trim()) return;
    setInviting(true);
    setInviteLink(null);
    try {
      const res = await apiFetch("/api/agency/invites", {
        method: "POST",
        body: JSON.stringify({
          agencyId: inviteAgencyId,
          email: inviteEmail.trim(),
          agencyRole: inviteRole,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, data?.error));
        return;
      }
      const data = await res.json().catch(() => ({}));
      setInviteLink(data.inviteLink || null);
      setInviteEmail("");
      fetchAgencies();
    } catch {
      notify.error("Request failed");
    } finally {
      setInviting(false);
    }
  };

  const fetchAgencyUsers = async (agencyId: string) => {
    try {
      const res = await apiFetch(`/api/admin/agencies/${agencyId}/users`);
      if (res.ok) setAgencyUsers(await res.json());
      else setAgencyUsers([]);
    } catch {
      setAgencyUsers([]);
    }
  };

  const openAgencyPanel = async (a: Agency) => {
    if (expandedAgencyId === a.id) {
      setExpandedAgencyId(null);
      return;
    }
    setExpandedAgencyId(a.id);
    setResetPasswordUserId(null);
    setResetPasswordNew("");
    setCreateUserEmail("");
    setCreateUserName("");
    setCreateUserPassword("");
    fetchAgencyUsers(a.id);
    setEditCredits(String(a.credits ?? 0));
    setEditPlan(a.plan);
    setEditCreditExempt(Boolean(a.creditExempt));
    setEditClientPortalAddOn(Boolean(a.clientPortalAddOn));
    setEditVideoGenerationAddOn(Boolean(a.videoGenerationAddOn));
    setEditSuspended(Boolean(a.suspended));
    setEditPartnerType(a.partnerType ?? "AGENCY");
    setEditCommissionModel(a.commissionModel ?? "");
    setEditCommissionPercent(a.commissionPercent != null ? String(a.commissionPercent) : "");
    setEditPartnerStatus(a.partnerStatus ?? "active");
    setEditPulseBadgeEnabled(Boolean(a.pulseBadgeEnabled));
    try {
      const res = await apiFetch(`/api/admin/agencies/${a.id}/features`);
      if (res.ok) {
        const list = (await res.json()) as { feature: string; enabled: boolean }[];
        const map = list.reduce(
          (acc, { feature, enabled }) => ({ ...acc, [feature]: enabled }),
          {} as Record<string, boolean>
        );
        setEditFeatures({
          own_api: !!map.own_api,
          trend_intelligence: !!map.trend_intelligence,
          ad_management: !!map.ad_management,
          social_listening: !!map.social_listening,
        });
      } else {
        setEditFeatures({
          own_api: false,
          trend_intelligence: false,
          ad_management: false,
          social_listening: false,
        });
      }
    } catch {
      setEditFeatures({
        own_api: false,
        trend_intelligence: false,
        ad_management: false,
        social_listening: false,
      });
    }
    try {
      const overrideRes = await apiFetch(`/api/admin/agencies/${a.id}/plan-override`);
      if (overrideRes.ok) {
        const ov = (await overrideRes.json()) as { maxClients?: number | null; maxContentPerMonth?: number | null };
        setEditPlanOverride({
          maxClients: ov.maxClients != null ? String(ov.maxClients) : "",
          maxContentPerMonth: ov.maxContentPerMonth != null ? String(ov.maxContentPerMonth) : "",
        });
      } else {
        setEditPlanOverride({ maxClients: "", maxContentPerMonth: "" });
      }
    } catch {
      setEditPlanOverride({ maxClients: "", maxContentPerMonth: "" });
    }
  };

  const handleSavePartner = async (agencyId: string) => {
    setSavingPartner(true);
    try {
      const res = await apiFetch(`/api/admin/agencies/${agencyId}/partner`, {
        method: "PATCH",
        body: JSON.stringify({
          partnerType: editPartnerType,
          commissionModel: editCommissionModel || null,
          commissionPercent: editCommissionPercent ? parseFloat(editCommissionPercent) : null,
          partnerStatus: editPartnerStatus,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, data?.error));
        return;
      }
      notify.success("Partner settings updated");
      fetchAgencies();
    } catch {
      notify.error("Request failed");
    } finally {
      setSavingPartner(false);
    }
  };

  const handleFeatureToggle = async (
    agencyId: string,
    feature: string,
    enabled: boolean
  ) => {
    try {
      const res = await apiFetch(
        `/api/admin/agencies/${agencyId}/features/${feature}`,
        { method: "PUT", body: JSON.stringify({ enabled }) }
      );
      if (res.ok) {
        setEditFeatures((prev) => ({ ...prev, [feature]: enabled }));
      } else {
        const data = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, data?.error));
      }
    } catch {
      notify.error("Failed to update feature");
    }
  };

  const handleSavePlanOverride = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!expandedAgencyId) return;
    setPlanOverrideSaving(true);
    try {
      const res = await apiFetch(`/api/admin/agencies/${expandedAgencyId}/plan-override`, {
        method: "PUT",
        body: JSON.stringify({
          maxClients: editPlanOverride?.maxClients ? parseInt(editPlanOverride.maxClients, 10) : null,
          maxContentPerMonth: editPlanOverride?.maxContentPerMonth ? parseInt(editPlanOverride.maxContentPerMonth, 10) : null,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, data?.error));
        return;
      }
    } catch {
      notify.error("Request failed");
    } finally {
      setPlanOverrideSaving(false);
    }
  };

  const handleClearPlanOverride = async () => {
    if (!expandedAgencyId) return;
    const ok = await requestConfirm({
      title: "Clear plan override",
      description: "Clear plan override? Partner will use standard plan limits.",
      confirmLabel: "Clear override",
      confirmVariant: "destructive",
    });
    if (!ok) return;
    setPlanOverrideSaving(true);
    try {
      const res = await apiFetch(`/api/admin/agencies/${expandedAgencyId}/plan-override`, {
        method: "PUT",
        body: JSON.stringify({ clear: true }),
      });
      if (res.ok) setEditPlanOverride({ maxClients: "", maxContentPerMonth: "" });
    } catch {
      notify.error("Request failed");
    } finally {
      setPlanOverrideSaving(false);
    }
  };

  const handleSaveAgency = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expandedAgencyId) return;
    setSaving(true);
    try {
      const res = await apiFetch(`/api/admin/agencies/${expandedAgencyId}`, {
        method: "PATCH",
        body: JSON.stringify({
          credits: parseInt(editCredits, 10) || 0,
          plan: editPlan.trim() || "starter",
          creditExempt: editCreditExempt,
          clientPortalAddOn: editClientPortalAddOn,
          videoGenerationAddOn: editVideoGenerationAddOn,
          suspended: editSuspended,
          pulseBadgeEnabled: editPulseBadgeEnabled,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, data?.error));
        return;
      }
      setExpandedAgencyId(null);
      fetchAgencies();
    } catch {
      notify.error("Request failed");
    } finally {
      setSaving(false);
    }
  };

  const filteredAgencies = agencies.filter(
    (a) =>
      a.name.toLowerCase().includes(search.toLowerCase()) ||
      a.slug.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-3 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
          <span className="text-sm text-slate-500 dark:text-slate-400">Loading agencies...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Partner Management
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Create, configure, and manage partners on the platform
          </p>
        </div>

        <div className="mb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Link href="/admin/plans" className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/95 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Plan Controls</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Manage limits, pricing, and enterprise features.</p>
          </Link>
          <Link href="/admin/roles" className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/95 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Roles & Permissions</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Configure platform and partner role templates.</p>
          </Link>
          <Link href="/admin/api-settings" className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/95 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">API Management</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Provider keys, fallback chains, and health checks.</p>
          </Link>
          <Link href="/admin/audit-logs" className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/95 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Audit & Monitoring</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Review admin actions and governance history.</p>
          </Link>
        </div>

        {/* Stats bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white dark:bg-slate-900/95 rounded-xl border border-slate-200 dark:border-slate-700 p-4">
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              {agencies.length}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Total partners</p>
          </div>
          <div className="bg-white dark:bg-slate-900/95 rounded-xl border border-slate-200 dark:border-slate-700 p-4">
            <p className="text-2xl font-bold text-emerald-600">
              {agencies.filter((a) => !a.suspended).length}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Active</p>
          </div>
          <div className="bg-white dark:bg-slate-900/95 rounded-xl border border-slate-200 dark:border-slate-700 p-4">
            <p className="text-2xl font-bold text-red-500">
              {agencies.filter((a) => a.suspended).length}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Suspended</p>
          </div>
          <div className="bg-white dark:bg-slate-900/95 rounded-xl border border-slate-200 dark:border-slate-700 p-4">
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              {agencies.reduce((sum, a) => sum + a._count.clients, 0)}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Total brands</p>
          </div>
        </div>

        {/* Tab navigation */}
        <div className="flex gap-1 mb-6 bg-slate-100 dark:bg-slate-800 rounded-lg p-1 w-fit">
          <button
            onClick={() => setActiveTab("overview")}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${
              activeTab === "overview"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            }`}
          >
            All partners ({agencies.length})
          </button>
          <button
            onClick={() => setActiveTab("create")}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${
              activeTab === "create"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            }`}
          >
            + New partner
          </button>
        </div>

        {activeTab === "create" && (
          <section className="bg-white dark:bg-slate-900/95 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 mb-8">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-1">
              Create new partner
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
              Set up partner details and optionally create the first admin user.
            </p>

            <form onSubmit={handleCreate} className="space-y-6">
              {/* Agency details */}
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Partner name <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="Acme Marketing"
                    className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 w-full bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-transparent"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    URL identifier <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={slug}
                      onChange={(e) => handleSlugChange(e.target.value)}
                      placeholder="acme-marketing"
                      className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 w-full bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-transparent font-mono text-sm"
                      required
                    />
                  </div>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                    Auto-generated from the name. Used in URLs and internal
                    references (e.g.{" "}
                    <code className="bg-slate-100 dark:bg-slate-800 px-1 rounded text-slate-800 dark:text-slate-200">
                      /agency/{slug || "acme-marketing"}
                    </code>
                    ). Lowercase letters, numbers, and hyphens only.
                  </p>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Plan
                  </label>
                  <select
                    value={initialPlan}
                    onChange={(e) => setInitialPlan(e.target.value)}
                    className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 w-full bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400"
                  >
                    <option value="free">Free</option>
                    <option value="starter">Starter</option>
                    <option value="pro">Pro</option>
                    <option value="enterprise">Enterprise</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Initial credits
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={initialCredits}
                    onChange={(e) => setInitialCredits(e.target.value)}
                    className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 w-full bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400"
                  />
                </div>
              </div>

              {/* Default admin user */}
              <div className="border-t border-slate-200 dark:border-slate-700 pt-5">
                <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100 dark:text-slate-100 mb-1">
                  Default admin user{" "}
                  <span className="text-slate-400 dark:text-slate-500 font-normal">(optional)</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Create the first super admin for this partner. They can sign in
                  immediately after creation. You can also invite users later.
                </p>
                <div className="grid md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Admin name
                    </label>
                    <input
                      type="text"
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      placeholder="John Doe"
                      className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 w-full text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Admin email
                    </label>
                    <input
                      type="email"
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      placeholder="admin@agency.com"
                      className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 w-full text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Password
                    </label>
                    <input
                      type="password"
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="Min 8 characters"
                      minLength={8}
                      className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 w-full text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={creating || !name.trim() || !slug.trim() || (!!adminEmail.trim() && (!adminPassword || adminPassword.length < 8))}
                  className="px-5 py-2.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 disabled:opacity-50 font-medium text-sm transition-colors"
                >
                  {creating ? "Creating..." : "Create partner"}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("overview")}
                  className="px-4 py-2.5 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  Cancel
                </button>
              </div>
            </form>
          </section>
        )}

        {activeTab === "overview" && (
          <>
            {/* Search */}
            <div className="mb-4">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search partners by name or identifier..."
                className="border border-slate-300 dark:border-slate-600 rounded-lg px-4 py-2.5 w-full md:w-96 text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-transparent"
              />
            </div>

            {/* Agency list */}
            <section className="bg-white dark:bg-slate-900/95 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
              {filteredAgencies.length === 0 ? (
                <div className="p-12 text-center">
                  <div className="text-4xl mb-3">🏢</div>
                  <p className="text-slate-500 dark:text-slate-400 font-medium">
                    {agencies.length === 0
                      ? "No partners yet"
                      : "No partners match your search"}
                  </p>
                  <p className="text-sm text-slate-400 dark:text-slate-500 mt-1">
                    {agencies.length === 0
                      ? 'Click "+ New partner" to create the first one.'
                      : "Try adjusting your search terms."}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredAgencies.map((a) => (
                    <div key={a.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                      {/* Agency row */}
                      <div className="px-5 py-4 flex items-center justify-between">
                        <div className="flex items-center gap-4 min-w-0">
                          <div
                            className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold text-sm shrink-0"
                            style={{
                              backgroundColor: `hsl(${a.name.charCodeAt(0) * 7}, 50%, 55%)`,
                            }}
                          >
                            {a.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {a.name}
                              </p>
                              {a.partnerType && a.partnerType !== "AGENCY" && (
                                <span className="text-[10px] bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded font-medium capitalize">
                                  {a.partnerType.toLowerCase()}
                                </span>
                              )}
                              {a.suspended && (
                                <span className="text-[10px] bg-red-100 text-red-700 px-1.5 py-0.5 rounded font-medium">
                                  Suspended
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-400 dark:text-slate-500 font-mono">
                              {a.slug}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <div className="hidden sm:flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                            <span>{a._count.users} users</span>
                            <span>{a._count.clients} brands</span>
                            <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-1 rounded-md font-medium">
                              {planDisplayName(a.plan)}
                            </span>
                            <span>
                              {a.creditExempt
                                ? "Unlimited"
                                : `${a.credits ?? 0} credits`}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => openAgencyPanel(a)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                              expandedAgencyId === a.id
                                ? "bg-indigo-100 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                            }`}
                          >
                            {expandedAgencyId === a.id ? "Close" : "Manage"}
                          </button>
                        </div>
                      </div>

                      {/* Mobile stats */}
                      <div className="sm:hidden px-5 pb-3 flex gap-3 text-xs text-slate-500 dark:text-slate-400">
                        <span>{a._count.users} users</span>
                        <span>{a._count.clients} brands</span>
                        <span>{planDisplayName(a.plan)}</span>
                        <span>
                          {a.creditExempt
                            ? "Unlimited"
                            : `${a.credits ?? 0} credits`}
                        </span>
                      </div>

                      {/* Expanded management panel */}
                      {expandedAgencyId === a.id && (
                        <div className="px-5 pb-5">
                          <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                            {/* Agency profile section */}
                            <div className="p-5 border-b border-slate-200 dark:border-slate-700">
                              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-3">
                                Partner profile
                              </h3>
                              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                                <div>
                                  <p className="text-xs text-slate-400">Name</p>
                                  <p className="text-slate-800 dark:text-slate-100 font-medium">
                                    {a.name}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-xs text-slate-400">
                                    URL identifier
                                  </p>
                                  <p className="text-slate-800 dark:text-slate-200 font-mono text-xs">
                                    {a.slug}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-xs text-slate-400">
                                    Created
                                  </p>
                                  <p className="text-slate-800 dark:text-slate-100">
                                    {a.createdAt
                                      ? new Date(
                                          a.createdAt
                                        ).toLocaleDateString()
                                      : "—"}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-xs text-slate-400">
                                    Status
                                  </p>
                                  <p
                                    className={
                                      a.suspended
                                        ? "text-red-600 font-medium"
                                        : "text-emerald-600 font-medium"
                                    }
                                  >
                                    {a.suspended ? "Suspended" : "Active"}
                                  </p>
                                </div>
                              </div>
                            </div>

                            {/* Partner type & commission */}
                            <div className="p-5 border-b border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-slate-900/40">
                              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-3">
                                Partner type & commission
                              </h3>
                              <div className="flex flex-wrap gap-4 items-end">
                                <div>
                                  <label className="block text-xs text-slate-500 mb-1">Partner type</label>
                                  <select value={editPartnerType} onChange={(e) => setEditPartnerType(e.target.value)} className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-1.5 w-36 text-sm bg-white dark:bg-slate-800 dark:text-slate-100">
                                    <option value="AGENCY">Agency</option>
                                    <option value="RESELLER">Reseller</option>
                                    <option value="ENTERPRISE">Enterprise</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-xs text-slate-500 mb-1">Commission model</label>
                                  <select value={editCommissionModel} onChange={(e) => setEditCommissionModel(e.target.value)} className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-1.5 w-40 text-sm bg-white dark:bg-slate-800 dark:text-slate-100">
                                    <option value="">None</option>
                                    <option value="revenue_share">Revenue share</option>
                                    <option value="per_client">Per client</option>
                                    <option value="flat_fee">Flat fee</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-xs text-slate-500 mb-1">Commission %</label>
                                  <input type="number" min={0} max={100} step={0.5} value={editCommissionPercent} onChange={(e) => setEditCommissionPercent(e.target.value)} placeholder="0" className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-1.5 w-20 text-sm bg-white dark:bg-slate-800 dark:text-slate-100" />
                                </div>
                                <div>
                                  <label className="block text-xs text-slate-500 mb-1">Status</label>
                                  <select value={editPartnerStatus} onChange={(e) => setEditPartnerStatus(e.target.value)} className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-1.5 w-28 text-sm bg-white dark:bg-slate-800 dark:text-slate-100">
                                    <option value="active">Active</option>
                                    <option value="pending">Pending</option>
                                    <option value="suspended">Suspended</option>
                                    <option value="inactive">Inactive</option>
                                  </select>
                                </div>
                                <button type="button" onClick={() => handleSavePartner(a.id)} disabled={savingPartner} className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg text-sm hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50">
                                  {savingPartner ? "Saving..." : "Save partner settings"}
                                </button>
                              </div>
                            </div>

                            {/* Agency users — create user & reset password */}
                            <div className="p-5 border-b border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-slate-900/40">
                              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1">
                                Partner users
                              </h3>
                              <p className="text-xs text-slate-500 mb-4">
                                Create users with passwords or reset passwords for existing users.
                              </p>
                              <div className="space-y-3 mb-4">
                                {agencyUsers.length === 0 ? (
                                  <p className="text-xs text-slate-500">No users yet. Create one below or invite via email.</p>
                                ) : (
                                  agencyUsers.map((u) => (
                                    <div key={u.id} className="flex items-center justify-between py-2 px-3 bg-white dark:bg-slate-900/80 rounded-lg border border-slate-200 dark:border-slate-600">
                                      <div>
                                        <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{u.name || u.email}</p>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">{u.email} · {(u.agencyRole || "").replace("AGENCY_", "")}</p>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => { setResetPasswordUserId(u.id); setResetPasswordNew(""); }}
                                        className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
                                      >
                                        Reset password
                                      </button>
                                    </div>
                                  ))
                                )}
                              </div>
                              {resetPasswordUserId && (
                                <form onSubmit={handleResetPassword} className="mb-4 p-3 bg-amber-50 dark:bg-amber-950/40 rounded-lg border border-amber-200 dark:border-amber-800/60">
                                  <p className="text-xs font-medium text-amber-800 dark:text-amber-200 mb-2">Set new password</p>
                                  <div className="flex gap-2 items-end flex-wrap">
                                    <input
                                      type="password"
                                      value={resetPasswordNew}
                                      onChange={(e) => setResetPasswordNew(e.target.value)}
                                      placeholder="New password (min 8 chars)"
                                      minLength={8}
                                      className="border border-slate-300 dark:border-slate-600 rounded px-2 py-1.5 text-sm w-48 bg-white dark:bg-slate-800 dark:text-slate-100"
                                    />
                                    <button type="submit" disabled={resettingPassword || resetPasswordNew.length < 8} className="px-3 py-1.5 bg-amber-600 text-white rounded text-xs disabled:opacity-50">
                                      {resettingPassword ? "Saving..." : "Save"}
                                    </button>
                                    <button type="button" onClick={() => { setResetPasswordUserId(null); setResetPasswordNew(""); }} className="text-slate-500 text-xs hover:text-slate-700">Cancel</button>
                                  </div>
                                </form>
                              )}
                              <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                                <p className="text-xs font-medium text-slate-700 mb-2">Create user with password</p>
                                <form onSubmit={handleCreateUser} className="flex flex-wrap gap-3 items-end">
                                  <div>
                                    <label className="block text-xs text-slate-500 mb-1">Email *</label>
                                    <input type="email" value={createUserEmail} onChange={(e) => setCreateUserEmail(e.target.value)} placeholder="user@agency.com" required className="border border-slate-300 dark:border-slate-600 rounded px-2 py-1.5 text-sm w-44 bg-white dark:bg-slate-800 dark:text-slate-100" />
                                  </div>
                                  <div>
                                    <label className="block text-xs text-slate-500 mb-1">Name</label>
                                    <input type="text" value={createUserName} onChange={(e) => setCreateUserName(e.target.value)} placeholder="John Doe" className="border border-slate-300 dark:border-slate-600 rounded px-2 py-1.5 text-sm w-32 bg-white dark:bg-slate-800 dark:text-slate-100" />
                                  </div>
                                  <div>
                                    <label className="block text-xs text-slate-500 mb-1">Password *</label>
                                    <input type="password" value={createUserPassword} onChange={(e) => setCreateUserPassword(e.target.value)} placeholder="Min 8 chars" minLength={8} required className="border border-slate-300 dark:border-slate-600 rounded px-2 py-1.5 text-sm w-36 bg-white dark:bg-slate-800 dark:text-slate-100" />
                                  </div>
                                  <div>
                                    <label className="block text-xs text-slate-500 mb-1">Role</label>
                                    <select value={createUserRole} onChange={(e) => setCreateUserRole(e.target.value)} className="border border-slate-300 dark:border-slate-600 rounded px-2 py-1.5 text-sm bg-white dark:bg-slate-800 dark:text-slate-100">
                                      <option value="AGENCY_SUPER_ADMIN">Super Admin</option>
                                      <option value="AGENCY_ADMIN">Admin</option>
                                      <option value="AGENCY_EDITOR">Editor</option>
                                      <option value="AGENCY_VIEWER">Viewer</option>
                                    </select>
                                  </div>
                                  <button type="submit" disabled={creatingUser || !createUserEmail.trim() || !createUserPassword} className="px-3 py-1.5 bg-indigo-600 text-white rounded text-sm disabled:opacity-50 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600">
                                    {creatingUser ? "Creating..." : "Create user"}
                                  </button>
                                </form>
                              </div>
                            </div>

                            {/* Settings section */}
                            <form
                              onSubmit={handleSaveAgency}
                              className="p-5 border-b border-slate-200 dark:border-slate-700"
                            >
                              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-3">
                                Credits & billing
                              </h3>
                              <div className="flex flex-wrap gap-4 items-end">
                                <div>
                                  <label className="block text-xs text-slate-500 mb-1">
                                    Credits
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    value={editCredits}
                                    onChange={(e) =>
                                      setEditCredits(e.target.value)
                                    }
                                    className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-1.5 w-28 text-sm bg-white dark:bg-slate-800 dark:text-slate-100"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs text-slate-500 mb-1">
                                    Plan
                                  </label>
                                  <select
                                    value={editPlan}
                                    onChange={(e) =>
                                      setEditPlan(e.target.value)
                                    }
                                    className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-1.5 w-32 text-sm"
                                  >
                                    <option value="free">Free</option>
                                    <option value="starter">Starter</option>
                                    <option value="pro">Pro</option>
                                    <option value="enterprise">
                                      Enterprise
                                    </option>
                                  </select>
                                </div>
                                <label className="flex items-center gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={editCreditExempt}
                                    onChange={(e) =>
                                      setEditCreditExempt(e.target.checked)
                                    }
                                    className="rounded border-slate-300"
                                  />
                                  <span className="text-sm text-slate-700">
                                    Unlimited credits
                                  </span>
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={editClientPortalAddOn}
                                    onChange={(e) =>
                                      setEditClientPortalAddOn(e.target.checked)
                                    }
                                    className="rounded border-slate-300"
                                  />
                                  <span className="text-sm text-slate-700">
                                    Client Portal add-on (stakeholder invites + /portal)
                                  </span>
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={editVideoGenerationAddOn}
                                    onChange={(e) =>
                                      setEditVideoGenerationAddOn(e.target.checked)
                                    }
                                    className="rounded border-slate-300"
                                  />
                                  <span className="text-sm text-slate-700">
                                    AI Video Generation add-on (Veo / Kling)
                                  </span>
                                </label>
                              </div>

                              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mt-5 mb-3">
                                Plan limits override
                              </h3>
                              <p className="text-xs text-slate-500 mb-3">
                                Override plan limits for this partner. Leave empty to use standard plan limits.
                              </p>
                              <div className="flex flex-wrap gap-4 items-end mb-4">
                                <div>
                                  <label className="block text-xs text-slate-500 mb-1">Max brands</label>
                                  <input
                                    type="number"
                                    min={0}
                                    value={editPlanOverride?.maxClients ?? ""}
                                    onChange={(e) =>
                                      setEditPlanOverride((p) => ({ maxClients: e.target.value, maxContentPerMonth: p?.maxContentPerMonth ?? "" }))
                                    }
                                    placeholder="Use plan default"
                                    className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-1.5 w-28 text-sm bg-white dark:bg-slate-800 dark:text-slate-100"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs text-slate-500 mb-1">Max content/month</label>
                                  <input
                                    type="number"
                                    min={0}
                                    value={editPlanOverride?.maxContentPerMonth ?? ""}
                                    onChange={(e) =>
                                      setEditPlanOverride((p) => ({ maxClients: p?.maxClients ?? "", maxContentPerMonth: e.target.value }))
                                    }
                                    placeholder="Use plan default"
                                    className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-1.5 w-28 text-sm bg-white dark:bg-slate-800 dark:text-slate-100"
                                  />
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleSavePlanOverride()}
                                  disabled={planOverrideSaving}
                                  className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg text-sm hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50"
                                >
                                  {planOverrideSaving ? "Saving…" : "Save override"}
                                </button>
                                {(editPlanOverride?.maxClients || editPlanOverride?.maxContentPerMonth) && (
                                  <button
                                    type="button"
                                    onClick={handleClearPlanOverride}
                                    disabled={planOverrideSaving}
                                    className="px-3 py-1.5 text-red-600 text-sm hover:bg-red-50 rounded-lg disabled:opacity-50"
                                  >
                                    Clear override
                                  </button>
                                )}
                              </div>

                              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mt-5 mb-3">
                                Access control
                              </h3>
                              <div className="flex flex-wrap gap-4 items-center">
                                <label className="flex items-center gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={editSuspended}
                                    onChange={(e) =>
                                      setEditSuspended(e.target.checked)
                                    }
                                    className="rounded border-slate-300"
                                  />
                                  <span className="text-sm text-slate-700">
                                    Suspended{" "}
                                    <span className="text-slate-400">
                                      (blocks all logins)
                                    </span>
                                  </span>
                                </label>
                              </div>

                              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mt-5 mb-3">
                                Feature flags
                              </h3>
                              <div className="flex flex-wrap gap-5">
                                <label className="flex items-center gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={editFeatures.own_api}
                                    onChange={(e) =>
                                      handleFeatureToggle(
                                        a.id,
                                        "own_api",
                                        e.target.checked
                                      )
                                    }
                                    className="rounded border-slate-300"
                                  />
                                  <span className="text-sm text-slate-700">
                                    Own API keys
                                  </span>
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={editFeatures.trend_intelligence}
                                    onChange={(e) =>
                                      handleFeatureToggle(
                                        a.id,
                                        "trend_intelligence",
                                        e.target.checked
                                      )
                                    }
                                    className="rounded border-slate-300"
                                  />
                                  <span className="text-sm text-slate-700">
                                    Trend intelligence
                                  </span>
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={editFeatures.ad_management}
                                    onChange={(e) =>
                                      handleFeatureToggle(
                                        a.id,
                                        "ad_management",
                                        e.target.checked
                                      )
                                    }
                                    className="rounded border-slate-300"
                                  />
                                  <span className="text-sm text-slate-700">
                                    Ad management
                                  </span>
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={editFeatures.social_listening}
                                    onChange={(e) =>
                                      handleFeatureToggle(
                                        a.id,
                                        "social_listening",
                                        e.target.checked
                                      )
                                    }
                                    className="rounded border-slate-300"
                                  />
                                  <span className="text-sm text-slate-700">
                                    Social listening
                                  </span>
                                </label>
                              </div>

                              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mt-5 mb-3">
                                Pulse badge
                              </h3>
                              <div className="flex flex-wrap gap-4 items-center">
                                <label className="flex items-center gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={editPulseBadgeEnabled}
                                    onChange={(e) =>
                                      setEditPulseBadgeEnabled(e.target.checked)
                                    }
                                    className="rounded border-slate-300"
                                  />
                                  <span className="text-sm text-slate-700">
                                    Allow public Pulse badge{" "}
                                    <span className="text-slate-400">
                                      (saved with agency changes)
                                    </span>
                                  </span>
                                </label>
                              </div>

                              <div className="flex items-center gap-3 mt-5 pt-4 border-t border-slate-200 dark:border-slate-700">
                                <button
                                  type="submit"
                                  disabled={saving}
                                  className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 disabled:opacity-50 transition-colors"
                                >
                                  {saving ? "Saving..." : "Save changes"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setExpandedAgencyId(null)}
                                  className="text-slate-500 dark:text-slate-400 text-sm hover:text-slate-700 dark:hover:text-slate-200"
                                >
                                  Cancel
                                </button>
                              </div>
                            </form>

                            {/* Invite user section */}
                            <div className="p-5">
                              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-3">
                                Invite user
                              </h3>
                              {inviteAgencyId === a.id ? (
                                <>
                                  <form
                                    onSubmit={handleInvite}
                                    className="flex flex-wrap gap-3 items-end"
                                  >
                                    <div>
                                      <label className="block text-xs text-slate-500 mb-1">
                                        Email
                                      </label>
                                      <input
                                        type="email"
                                        value={inviteEmail}
                                        onChange={(e) =>
                                          setInviteEmail(e.target.value)
                                        }
                                        placeholder="user@agency.com"
                                        className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-1.5 text-sm w-52 bg-white dark:bg-slate-800 dark:text-slate-100"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-xs text-slate-500 mb-1">
                                        Role
                                      </label>
                                      <select
                                        value={inviteRole}
                                        onChange={(e) =>
                                          setInviteRole(e.target.value)
                                        }
                                        className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-1.5 text-sm"
                                      >
                                        <option value="AGENCY_SUPER_ADMIN">
                                          Super Admin
                                        </option>
                                        <option value="AGENCY_ADMIN">
                                          Admin
                                        </option>
                                        <option value="AGENCY_EDITOR">
                                          Editor
                                        </option>
                                        <option value="AGENCY_VIEWER">
                                          Viewer
                                        </option>
                                      </select>
                                    </div>
                                    <button
                                      type="submit"
                                      disabled={inviting || !inviteEmail.trim()}
                                      className="px-4 py-1.5 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 disabled:opacity-50"
                                    >
                                      {inviting ? "Sending..." : "Send invite"}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setInviteAgencyId(null);
                                        setInviteLink(null);
                                      }}
                                      className="text-slate-500 text-sm"
                                    >
                                      Cancel
                                    </button>
                                  </form>
                                  {inviteLink && (
                                    <div className="mt-3 p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-lg border border-emerald-200 dark:border-emerald-800/60">
                                      <p className="text-sm text-emerald-800 dark:text-emerald-200 font-medium mb-1">
                                        Invite sent!
                                      </p>
                                      <p className="text-xs text-emerald-700 dark:text-emerald-300 break-all">
                                        <a
                                          href={inviteLink}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="underline"
                                        >
                                          {inviteLink}
                                        </a>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            navigator.clipboard.writeText(
                                              inviteLink
                                            )
                                          }
                                          className="ml-2 text-emerald-600 dark:text-emerald-400 hover:underline"
                                        >
                                          Copy
                                        </button>
                                      </p>
                                    </div>
                                  )}
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setInviteAgencyId(a.id)}
                                  className="px-4 py-2 text-sm font-medium text-indigo-600 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-950/60 transition-colors"
                                >
                                  + Invite a user
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
      {dialog}
    </div>
  );
}
