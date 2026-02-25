"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";

interface Agency {
  id: string;
  name: string;
  slug: string;
  plan: string;
  credits: number | null;
  creditExempt?: boolean;
  suspended?: boolean;
  logoUrl?: string | null;
  createdAt?: string;
  _count: { users: number; clients: number };
}

type Tab = "overview" | "create";

export default function AdminPage() {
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
  const [editSuspended, setEditSuspended] = useState(false);
  const [editFeatures, setEditFeatures] = useState<{
    own_api: boolean;
    trend_intelligence: boolean;
    ad_management: boolean;
  }>({ own_api: false, trend_intelligence: false, ad_management: false });
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");

  const router = useRouter();

  useEffect(() => {
    fetchAgencies();
  }, []);

  const fetchAgencies = async () => {
    try {
      const res = await fetch("/api/admin/agencies", { credentials: "include" });
      if (res.status === 401) {
        const body = await res.json().catch(() => ({}));
        console.error("[admin] fetchAgencies 401:", JSON.stringify(body));
        alert(`Auth error loading agencies: ${JSON.stringify(body)}`);
        return;
      }
      if (res.status === 403) {
        router.push("/dashboard");
        return;
      }
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setAgencies(data);
    } catch (e) {
      console.error(e);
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
      alert("If you provide admin email, a password (min 8 characters) is required.");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/admin/agencies", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          slug: slug.trim(),
          plan: initialPlan.trim() || "free",
          credits: parseInt(initialCredits, 10) || 0,
          adminEmail: adminEmail.trim() || undefined,
          adminName: adminName.trim() || undefined,
          adminPassword: adminPassword || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Failed to create agency");
        return;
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
      alert("Request failed");
    } finally {
      setCreating(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expandedAgencyId || !createUserEmail.trim() || !createUserPassword) return;
    setCreatingUser(true);
    try {
      const res = await fetch(`/api/admin/agencies/${expandedAgencyId}/users`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: createUserEmail.trim(),
          name: createUserName.trim() || undefined,
          password: createUserPassword,
          agencyRole: createUserRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Failed to create user");
        return;
      }
      setCreateUserEmail("");
      setCreateUserName("");
      setCreateUserPassword("");
      setAgencyUsers(Array.isArray(data) ? data : []);
      fetchAgencies();
    } catch {
      alert("Request failed");
    } finally {
      setCreatingUser(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPasswordUserId || !resetPasswordNew) return;
    setResettingPassword(true);
    try {
      const res = await fetch(`/api/admin/users/${resetPasswordUserId}/set-password`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: resetPasswordNew }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Failed to reset password");
        return;
      }
      setResetPasswordUserId(null);
      setResetPasswordNew("");
    } catch {
      alert("Request failed");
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
      const res = await fetch("/api/agency/invites", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agencyId: inviteAgencyId,
          email: inviteEmail.trim(),
          agencyRole: inviteRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Failed to create invite");
        return;
      }
      setInviteLink(data.inviteLink || null);
      setInviteEmail("");
      fetchAgencies();
    } catch {
      alert("Request failed");
    } finally {
      setInviting(false);
    }
  };

  const fetchAgencyUsers = async (agencyId: string) => {
    try {
      const res = await fetch(`/api/admin/agencies/${agencyId}/users`, { credentials: "include" });
      if (res.ok) {
        setAgencyUsers(await res.json());
      } else {
        const errBody = await res.text().catch(() => "");
        console.error(`[admin] fetchAgencyUsers ${res.status}:`, errBody);
        setAgencyUsers([]);
      }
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
    setEditSuspended(Boolean(a.suspended));
    try {
      const fr = await fetch(`/api/admin/agencies/${a.id}/features`, { credentials: "include" });
      if (fr.ok) {
        const list = (await fr.json()) as {
          feature: string;
          enabled: boolean;
        }[];
        const map = list.reduce(
          (acc, { feature, enabled }) => ({ ...acc, [feature]: enabled }),
          {} as Record<string, boolean>
        );
        setEditFeatures({
          own_api: !!map.own_api,
          trend_intelligence: !!map.trend_intelligence,
          ad_management: !!map.ad_management,
        });
      } else {
        const errBody = await fr.text().catch(() => "");
        console.error(`[admin] fetchFeatures ${fr.status}:`, errBody);
        setEditFeatures({
          own_api: false,
          trend_intelligence: false,
          ad_management: false,
        });
      }
    } catch {
      setEditFeatures({
        own_api: false,
        trend_intelligence: false,
        ad_management: false,
      });
    }
  };

  const handleFeatureToggle = async (
    agencyId: string,
    feature: string,
    enabled: boolean
  ) => {
    try {
      const res = await fetch(
        `/api/admin/agencies/${agencyId}/features/${feature}`,
        {
          method: "PUT",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ enabled }),
        }
      );
      if (res.ok) {
        setEditFeatures((prev) => ({ ...prev, [feature]: enabled }));
      } else {
        const body = await res.json().catch(() => ({}));
        console.error(`[admin] featureToggle ${res.status}:`, JSON.stringify(body));
        alert(`Feature update failed (${res.status}): ${body.error || "Unknown error"}`);
      }
    } catch {
      alert("Failed to update feature");
    }
  };

  const handleSaveAgency = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expandedAgencyId) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/agencies/${expandedAgencyId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credits: parseInt(editCredits, 10) || 0,
          plan: editPlan.trim() || "free",
          creditExempt: editCreditExempt,
          suspended: editSuspended,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        console.error(`[admin] saveAgency ${res.status}:`, JSON.stringify(data));
        alert(`Save failed (${res.status}): ${data.error || "Unknown error"}\n\nDebug: ${JSON.stringify(data.debug || {})}`);
        return;
      }
      setExpandedAgencyId(null);
      fetchAgencies();
    } catch {
      alert("Request failed");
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
          <span className="text-sm text-slate-500">Loading agencies...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900">
            Agency Management
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Create, configure, and manage agencies on the platform
          </p>
        </div>

        {/* Stats bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-2xl font-bold text-slate-900">
              {agencies.length}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Total agencies</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-2xl font-bold text-emerald-600">
              {agencies.filter((a) => !a.suspended).length}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Active</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-2xl font-bold text-red-500">
              {agencies.filter((a) => a.suspended).length}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Suspended</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-2xl font-bold text-slate-900">
              {agencies.reduce((sum, a) => sum + a._count.clients, 0)}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Total clients</p>
          </div>
        </div>

        {/* Tab navigation */}
        <div className="flex gap-1 mb-6 bg-slate-100 rounded-lg p-1 w-fit">
          <button
            onClick={() => setActiveTab("overview")}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${
              activeTab === "overview"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            All agencies ({agencies.length})
          </button>
          <button
            onClick={() => setActiveTab("create")}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${
              activeTab === "create"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            + New agency
          </button>
        </div>

        {activeTab === "create" && (
          <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 mb-8">
            <h2 className="text-lg font-semibold text-slate-900 mb-1">
              Create new agency
            </h2>
            <p className="text-sm text-slate-500 mb-6">
              Set up agency details and optionally create the first admin user.
            </p>

            <form onSubmit={handleCreate} className="space-y-6">
              {/* Agency details */}
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Agency name <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="Acme Marketing"
                    className="border border-slate-300 rounded-lg px-3 py-2 w-full focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    URL identifier <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={slug}
                      onChange={(e) => handleSlugChange(e.target.value)}
                      placeholder="acme-marketing"
                      className="border border-slate-300 rounded-lg px-3 py-2 w-full focus:ring-2 focus:ring-indigo-500 focus:border-transparent font-mono text-sm"
                      required
                    />
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Auto-generated from the name. Used in URLs and internal
                    references (e.g.{" "}
                    <code className="bg-slate-100 px-1 rounded">
                      /agency/{slug || "acme-marketing"}
                    </code>
                    ). Lowercase letters, numbers, and hyphens only.
                  </p>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Plan
                  </label>
                  <select
                    value={initialPlan}
                    onChange={(e) => setInitialPlan(e.target.value)}
                    className="border border-slate-300 rounded-lg px-3 py-2 w-full focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="free">Free</option>
                    <option value="starter">Starter</option>
                    <option value="pro">Pro</option>
                    <option value="enterprise">Enterprise</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Initial credits
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={initialCredits}
                    onChange={(e) => setInitialCredits(e.target.value)}
                    className="border border-slate-300 rounded-lg px-3 py-2 w-full focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {/* Default admin user */}
              <div className="border-t border-slate-200 pt-5">
                <h3 className="text-sm font-semibold text-slate-800 mb-1">
                  Default admin user{" "}
                  <span className="text-slate-400 font-normal">(optional)</span>
                </h3>
                <p className="text-xs text-slate-500 mb-4">
                  Create the first super admin for this agency. They can sign in
                  immediately after creation. You can also invite users later.
                </p>
                <div className="grid md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Admin name
                    </label>
                    <input
                      type="text"
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      placeholder="John Doe"
                      className="border border-slate-300 rounded-lg px-3 py-2 w-full text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Admin email
                    </label>
                    <input
                      type="email"
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      placeholder="admin@agency.com"
                      className="border border-slate-300 rounded-lg px-3 py-2 w-full text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Password
                    </label>
                    <input
                      type="password"
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="Min 8 characters"
                      minLength={8}
                      className="border border-slate-300 rounded-lg px-3 py-2 w-full text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={creating || !name.trim() || !slug.trim() || (!!adminEmail.trim() && (!adminPassword || adminPassword.length < 8))}
                  className="px-5 py-2.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 font-medium text-sm transition-colors"
                >
                  {creating ? "Creating..." : "Create agency"}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("overview")}
                  className="px-4 py-2.5 text-sm text-slate-500 hover:text-slate-700"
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
                placeholder="Search agencies by name or identifier..."
                className="border border-slate-300 rounded-lg px-4 py-2.5 w-full md:w-96 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>

            {/* Agency list */}
            <section className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
              {filteredAgencies.length === 0 ? (
                <div className="p-12 text-center">
                  <div className="text-4xl mb-3">🏢</div>
                  <p className="text-slate-500 font-medium">
                    {agencies.length === 0
                      ? "No agencies yet"
                      : "No agencies match your search"}
                  </p>
                  <p className="text-sm text-slate-400 mt-1">
                    {agencies.length === 0
                      ? 'Click "+ New agency" to create the first one.'
                      : "Try adjusting your search terms."}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {filteredAgencies.map((a) => (
                    <div key={a.id} className="hover:bg-slate-50/50 transition-colors">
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
                              <p className="font-semibold text-slate-900 truncate">
                                {a.name}
                              </p>
                              {a.suspended && (
                                <span className="text-[10px] bg-red-100 text-red-700 px-1.5 py-0.5 rounded font-medium">
                                  Suspended
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-400 font-mono">
                              {a.slug}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <div className="hidden sm:flex items-center gap-4 text-xs text-slate-500">
                            <span>{a._count.users} users</span>
                            <span>{a._count.clients} clients</span>
                            <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded-md font-medium capitalize">
                              {a.plan}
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
                                ? "bg-indigo-100 text-indigo-700"
                                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                            }`}
                          >
                            {expandedAgencyId === a.id ? "Close" : "Manage"}
                          </button>
                        </div>
                      </div>

                      {/* Mobile stats */}
                      <div className="sm:hidden px-5 pb-3 flex gap-3 text-xs text-slate-500">
                        <span>{a._count.users} users</span>
                        <span>{a._count.clients} clients</span>
                        <span className="capitalize">{a.plan}</span>
                        <span>
                          {a.creditExempt
                            ? "Unlimited"
                            : `${a.credits ?? 0} credits`}
                        </span>
                      </div>

                      {/* Expanded management panel */}
                      {expandedAgencyId === a.id && (
                        <div className="px-5 pb-5">
                          <div className="bg-slate-50 rounded-xl border border-slate-200 overflow-hidden">
                            {/* Agency profile section */}
                            <div className="p-5 border-b border-slate-200">
                              <h3 className="text-sm font-semibold text-slate-800 mb-3">
                                Agency profile
                              </h3>
                              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                                <div>
                                  <p className="text-xs text-slate-400">Name</p>
                                  <p className="text-slate-800 font-medium">
                                    {a.name}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-xs text-slate-400">
                                    URL identifier
                                  </p>
                                  <p className="text-slate-800 font-mono text-xs">
                                    {a.slug}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-xs text-slate-400">
                                    Created
                                  </p>
                                  <p className="text-slate-800">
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

                            {/* Agency users — create user & reset password */}
                            <div className="p-5 border-b border-slate-200 bg-white/50">
                              <h3 className="text-sm font-semibold text-slate-800 mb-1">
                                Agency users
                              </h3>
                              <p className="text-xs text-slate-500 mb-4">
                                Create users with passwords or reset passwords for existing users.
                              </p>
                              <div className="space-y-3 mb-4">
                                {agencyUsers.length === 0 ? (
                                  <p className="text-xs text-slate-500">No users yet. Create one below or invite via email.</p>
                                ) : (
                                  agencyUsers.map((u) => (
                                    <div key={u.id} className="flex items-center justify-between py-2 px-3 bg-white rounded-lg border border-slate-200">
                                      <div>
                                        <p className="text-sm font-medium text-slate-800">{u.name || u.email}</p>
                                        <p className="text-xs text-slate-500">{u.email} · {(u.agencyRole || "").replace("AGENCY_", "")}</p>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => { setResetPasswordUserId(u.id); setResetPasswordNew(""); }}
                                        className="text-xs text-indigo-600 hover:underline font-medium"
                                      >
                                        Reset password
                                      </button>
                                    </div>
                                  ))
                                )}
                              </div>
                              {resetPasswordUserId && (
                                <form onSubmit={handleResetPassword} className="mb-4 p-3 bg-amber-50 rounded-lg border border-amber-200">
                                  <p className="text-xs font-medium text-amber-800 mb-2">Set new password</p>
                                  <div className="flex gap-2 items-end flex-wrap">
                                    <input
                                      type="password"
                                      value={resetPasswordNew}
                                      onChange={(e) => setResetPasswordNew(e.target.value)}
                                      placeholder="New password (min 8 chars)"
                                      minLength={8}
                                      className="border border-slate-300 rounded px-2 py-1.5 text-sm w-48"
                                    />
                                    <button type="submit" disabled={resettingPassword || resetPasswordNew.length < 8} className="px-3 py-1.5 bg-amber-600 text-white rounded text-xs disabled:opacity-50">
                                      {resettingPassword ? "Saving..." : "Save"}
                                    </button>
                                    <button type="button" onClick={() => { setResetPasswordUserId(null); setResetPasswordNew(""); }} className="text-slate-500 text-xs hover:text-slate-700">Cancel</button>
                                  </div>
                                </form>
                              )}
                              <div className="pt-2 border-t border-slate-200">
                                <p className="text-xs font-medium text-slate-700 mb-2">Create user with password</p>
                                <form onSubmit={handleCreateUser} className="flex flex-wrap gap-3 items-end">
                                  <div>
                                    <label className="block text-xs text-slate-500 mb-1">Email *</label>
                                    <input type="email" value={createUserEmail} onChange={(e) => setCreateUserEmail(e.target.value)} placeholder="user@agency.com" required className="border border-slate-300 rounded px-2 py-1.5 text-sm w-44" />
                                  </div>
                                  <div>
                                    <label className="block text-xs text-slate-500 mb-1">Name</label>
                                    <input type="text" value={createUserName} onChange={(e) => setCreateUserName(e.target.value)} placeholder="John Doe" className="border border-slate-300 rounded px-2 py-1.5 text-sm w-32" />
                                  </div>
                                  <div>
                                    <label className="block text-xs text-slate-500 mb-1">Password *</label>
                                    <input type="password" value={createUserPassword} onChange={(e) => setCreateUserPassword(e.target.value)} placeholder="Min 8 chars" minLength={8} required className="border border-slate-300 rounded px-2 py-1.5 text-sm w-36" />
                                  </div>
                                  <div>
                                    <label className="block text-xs text-slate-500 mb-1">Role</label>
                                    <select value={createUserRole} onChange={(e) => setCreateUserRole(e.target.value)} className="border border-slate-300 rounded px-2 py-1.5 text-sm">
                                      <option value="AGENCY_SUPER_ADMIN">Super Admin</option>
                                      <option value="AGENCY_ADMIN">Admin</option>
                                      <option value="AGENCY_EDITOR">Editor</option>
                                      <option value="AGENCY_VIEWER">Viewer</option>
                                    </select>
                                  </div>
                                  <button type="submit" disabled={creatingUser || !createUserEmail.trim() || !createUserPassword} className="px-3 py-1.5 bg-indigo-600 text-white rounded text-sm disabled:opacity-50 hover:bg-indigo-700">
                                    {creatingUser ? "Creating..." : "Create user"}
                                  </button>
                                </form>
                              </div>
                            </div>

                            {/* Settings section */}
                            <form
                              onSubmit={handleSaveAgency}
                              className="p-5 border-b border-slate-200"
                            >
                              <h3 className="text-sm font-semibold text-slate-800 mb-3">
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
                                    className="border border-slate-300 rounded-lg px-3 py-1.5 w-28 text-sm"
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
                                    className="border border-slate-300 rounded-lg px-3 py-1.5 w-32 text-sm"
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
                              </div>

                              <h3 className="text-sm font-semibold text-slate-800 mt-5 mb-3">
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

                              <h3 className="text-sm font-semibold text-slate-800 mt-5 mb-3">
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
                              </div>

                              <div className="flex items-center gap-3 mt-5 pt-4 border-t border-slate-200">
                                <button
                                  type="submit"
                                  disabled={saving}
                                  className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                                >
                                  {saving ? "Saving..." : "Save changes"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setExpandedAgencyId(null)}
                                  className="text-slate-500 text-sm hover:text-slate-700"
                                >
                                  Cancel
                                </button>
                              </div>
                            </form>

                            {/* Invite user section */}
                            <div className="p-5">
                              <h3 className="text-sm font-semibold text-slate-800 mb-3">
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
                                        className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm w-52"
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
                                        className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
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
                                      className="px-4 py-1.5 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700 disabled:opacity-50"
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
                                    <div className="mt-3 p-3 bg-emerald-50 rounded-lg border border-emerald-200">
                                      <p className="text-sm text-emerald-800 font-medium mb-1">
                                        Invite sent!
                                      </p>
                                      <p className="text-xs text-emerald-700 break-all">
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
                                          className="ml-2 text-emerald-600 hover:underline"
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
                                  className="px-4 py-2 text-sm font-medium text-indigo-600 bg-indigo-50 rounded-lg hover:bg-indigo-100 transition-colors"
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
    </div>
  );
}
