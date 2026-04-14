"use client";

import { useEffect, useState, useCallback } from "react";
import { useAdminToken } from "../AdminTokenProvider";
import { ROLE_TEMPLATES, ALL_PERMISSIONS, type RoleTemplate } from "@/lib/permissions";
import { useConfirm } from "@/hooks/use-confirm";

interface CustomRole {
  id: string;
  name: string;
  description: string | null;
  tier: string;
  baseTemplate: string | null;
  permissions: string[];
  agencyId: string | null;
  isActive: boolean;
}

export default function RolesPage() {
  const { requestConfirm, dialog } = useConfirm();
  const token = useAdminToken();
  const [roles, setRoles] = useState<CustomRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<"templates" | "custom">("templates");

  const [form, setForm] = useState({
    name: "",
    description: "",
    tier: "partner" as string,
    baseTemplate: "" as string,
    permissions: [] as string[],
  });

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

  const fetchRoles = useCallback(async () => {
    const res = await apiFetch("/api/admin/roles");
    if (res.ok) {
      setRoles(await res.json());
    }
    setLoading(false);
  }, [apiFetch]);

  useEffect(() => { fetchRoles(); }, [fetchRoles]);

  const resetForm = () => {
    setForm({ name: "", description: "", tier: "partner", baseTemplate: "", permissions: [] });
    setEditId(null);
    setShowCreate(false);
    setError("");
  };

  const handleCloneTemplate = (templateKey: string, template: RoleTemplate) => {
    setForm({
      name: `Custom ${template.label}`,
      description: template.description ?? "",
      tier: template.tier,
      baseTemplate: templateKey,
      permissions: [...template.permissions],
    });
    setEditId(null);
    setShowCreate(true);
    setError("");
  };

  const handleEditTemplate = (templateKey: string, template: RoleTemplate) => {
    const existing = roles.find((r) => r.name === template.label);
    setForm({
      name: template.label,
      description: template.description ?? "",
      tier: template.tier,
      baseTemplate: templateKey,
      permissions: [...template.permissions],
    });
    setEditId(existing?.id ?? null);
    setActiveTab("custom");
    setShowCreate(true);
    setError("");
  };

  const handleEdit = (role: CustomRole) => {
    setForm({
      name: role.name,
      description: role.description ?? "",
      tier: role.tier,
      baseTemplate: role.baseTemplate ?? "",
      permissions: [...role.permissions],
    });
    setEditId(role.id);
    setShowCreate(true);
    setError("");
  };

  const togglePermission = (perm: string) => {
    setForm((f) => ({
      ...f,
      permissions: f.permissions.includes(perm)
        ? f.permissions.filter((p) => p !== perm)
        : [...f.permissions, perm],
    }));
  };

  const handleSave = async () => {
    if (!form.name.trim()) { setError("Name is required"); return; }
    setSaving(true);
    setError("");
    try {
      const method = editId ? "PATCH" : "POST";
      const url = editId ? `/api/admin/roles/${editId}` : "/api/admin/roles";
      const res = await apiFetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editId ? { name: form.name, description: form.description, permissions: form.permissions } : form),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Failed to save");
        return;
      }
      resetForm();
      fetchRoles();
    } catch {
      setError("Request failed");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await requestConfirm({
      title: "Delete custom role",
      description: "Delete this custom role? Agencies using it may need reassignment.",
      confirmLabel: "Delete",
      confirmVariant: "destructive",
    });
    if (!ok) return;
    try {
      const res = await apiFetch(`/api/admin/roles/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(typeof d?.error === "string" ? d.error : "Failed to delete role");
        return;
      }
      fetchRoles();
    } catch {
      setError("Network error deleting role");
    }
  };

  const permissionGroups = groupPermissions();

  if (loading) {
    return (
      <>
        {dialog}
        <div className="flex items-center justify-center h-64">
          <div className="text-slate-500 dark:text-slate-400">Loading roles...</div>
        </div>
      </>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Roles & Permissions</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Manage predefined role templates and create custom roles</p>
        </div>
        <button onClick={() => { resetForm(); setShowCreate(true); setActiveTab("custom"); }} className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-sm font-medium">
          Create custom role
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-slate-100 dark:bg-slate-800 rounded-lg p-1 w-fit">
        <button onClick={() => setActiveTab("templates")} className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${activeTab === "templates" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"}`}>
          Predefined Templates ({Object.keys(ROLE_TEMPLATES).length})
        </button>
        <button onClick={() => setActiveTab("custom")} className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${activeTab === "custom" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"}`}>
          Custom Roles ({roles.length})
        </button>
      </div>

      {/* Predefined Templates */}
      {activeTab === "templates" && (
        <div className="space-y-3">
          {Object.entries(ROLE_TEMPLATES).map(([key, template]) => (
            <div key={key} className="bg-white dark:bg-slate-900/95 rounded-xl border border-slate-200 dark:border-slate-700 p-5">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-semibold text-slate-900 dark:text-slate-100">{template.label}</h3>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      template.tier === "platform" ? "bg-purple-100 text-purple-700" :
                      template.tier === "partner" ? "bg-blue-100 text-blue-700" :
                      "bg-emerald-100 text-emerald-700"
                    }`}>{template.tier}</span>
                    <span className="text-xs text-slate-400 dark:text-slate-500 font-mono">{key}</span>
                  </div>
                  {template.description && <p className="text-sm text-slate-500 dark:text-slate-400 mb-2">{template.description}</p>}
                  <div className="flex flex-wrap gap-1">
                    {template.permissions.map((p) => (
                      <span key={p} className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded text-xs">{p}</span>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 ml-4">
                  <button onClick={() => handleEditTemplate(key, template)} className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap">
                    Edit as custom
                  </button>
                  <button onClick={() => handleCloneTemplate(key, template)} className="text-xs text-slate-500 dark:text-slate-400 hover:underline whitespace-nowrap">
                    Clone as custom
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Custom Roles */}
      {activeTab === "custom" && (
        <div className="space-y-3">
          {roles.length === 0 && !showCreate ? (
            <div className="bg-white dark:bg-slate-900/95 rounded-xl border border-slate-200 dark:border-slate-700 p-8 text-center">
              <p className="text-slate-500 dark:text-slate-400 mb-2">No custom roles created yet.</p>
              <p className="text-sm text-slate-400 dark:text-slate-500">Clone a predefined template or create a new role from scratch.</p>
            </div>
          ) : (
            roles.map((role) => (
              <div key={role.id} className={`bg-white dark:bg-slate-900/95 rounded-xl border ${role.isActive ? "border-slate-200 dark:border-slate-700" : "border-slate-200 dark:border-slate-700 opacity-60"} p-5`}>
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold text-slate-900 dark:text-slate-100">{role.name}</h3>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        role.tier === "platform" ? "bg-purple-100 text-purple-700" :
                        role.tier === "partner" ? "bg-blue-100 text-blue-700" :
                        "bg-emerald-100 text-emerald-700"
                      }`}>{role.tier}</span>
                      {role.baseTemplate && <span className="text-xs text-slate-400 dark:text-slate-500">from {role.baseTemplate}</span>}
                      {!role.isActive && <span className="text-xs text-red-500">Inactive</span>}
                    </div>
                    {role.description && <p className="text-sm text-slate-500 dark:text-slate-400 mb-2">{role.description}</p>}
                    <div className="flex flex-wrap gap-1">
                      {role.permissions.map((p) => (
                        <span key={p} className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded text-xs">{p}</span>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 ml-4">
                    <button onClick={() => handleEdit(role)} className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline">Edit</button>
                    <button onClick={() => handleDelete(role.id)} className="text-xs text-red-600 dark:text-red-400 hover:underline">Delete</button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Create/Edit Form */}
      {showCreate && (
        <div className="mt-6 bg-white dark:bg-slate-900/95 rounded-xl border border-slate-200 dark:border-slate-700 p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">{editId ? "Edit custom role" : "Create custom role"}</h2>
          {error && <div className="mb-4 p-3 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 rounded text-sm border border-red-100 dark:border-red-900/50">{error}</div>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Name</label>
              <input type="text" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 outline-none" placeholder="e.g. Content Strategist" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Tier</label>
              <select value={form.tier} onChange={(e) => setForm((f) => ({ ...f, tier: e.target.value }))} disabled={!!editId} className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 dark:text-slate-100 disabled:bg-slate-100 dark:disabled:bg-slate-800/60">
                <option value="platform">Platform</option>
                <option value="partner">Partner</option>
                <option value="client">Client</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Description</label>
              <input type="text" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 outline-none" placeholder="Brief description of this role" />
            </div>
          </div>
          <div className="mb-4">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Permissions ({form.permissions.length} selected)</label>
            <div className="space-y-4">
              {Object.entries(permissionGroups).map(([group, perms]) => (
                <div key={group}>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">{group}</p>
                  <div className="flex flex-wrap gap-2">
                    {perms.map((p) => (
                      <button key={p} type="button" onClick={() => togglePermission(p)} className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                        form.permissions.includes(p) ? "bg-indigo-100 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-600 hover:bg-slate-200 dark:hover:bg-slate-700"
                      }`}>
                        {p.split(".")[1]}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex gap-3">
            <button onClick={handleSave} disabled={saving} className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 disabled:opacity-50 text-sm">
              {saving ? "Saving..." : editId ? "Update" : "Create"}
            </button>
            <button onClick={resetForm} className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 text-sm">Cancel</button>
          </div>
        </div>
      )}
      {dialog}
    </div>
  );
}

function groupPermissions(): Record<string, string[]> {
  const groups: Record<string, string[]> = {};
  for (const key of ALL_PERMISSIONS) {
    const group = key.split(".")[0];
    if (!groups[group]) groups[group] = [];
    groups[group].push(key);
  }
  return groups;
}
