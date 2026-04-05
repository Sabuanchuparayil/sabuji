"use client";

import { useEffect, useState, useCallback } from "react";
import { useAdminToken } from "../AdminTokenProvider";
import { PARTNER_TYPES } from "@/lib/permissions";
import { toast } from "sonner";

interface Agency {
  id: string;
  name: string;
  slug: string;
  plan: string;
  partnerType?: string;
  partnerStatus?: string;
  commissionModel?: string | null;
  commissionPercent?: number | null;
  suspended?: boolean;
  _count: { users: number; clients: number };
}

const PARTNER_TYPE_OPTIONS = ["AGENCY", "FREELANCER", "RESELLER", "AFFILIATE", "ENTERPRISE"] as const;
const PARTNER_STATUS_OPTIONS = ["active", "pending", "suspended"] as const;

const TYPE_COLORS: Record<string, { bg: string; text: string }> = {
  AGENCY: { bg: "bg-blue-100", text: "text-blue-700" },
  FREELANCER: { bg: "bg-emerald-100", text: "text-emerald-700" },
  RESELLER: { bg: "bg-purple-100", text: "text-purple-700" },
  AFFILIATE: { bg: "bg-amber-100", text: "text-amber-700" },
  ENTERPRISE: { bg: "bg-slate-100", text: "text-slate-700" },
};

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  active: { bg: "bg-emerald-100", text: "text-emerald-700" },
  pending: { bg: "bg-amber-100", text: "text-amber-700" },
  suspended: { bg: "bg-red-100", text: "text-red-700" },
};

export default function PartnerTypesPage() {
  const token = useAdminToken();
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPartnerType, setEditPartnerType] = useState("AGENCY");
  const [editPartnerStatus, setEditPartnerStatus] = useState("active");

  const apiFetch = useCallback(
    (url: string, opts?: RequestInit) => {
      const headers: Record<string, string> = {
        Authorization: `Bearer ${token}`,
        ...(opts?.headers as Record<string, string> | undefined),
      };
      if (opts?.body) headers["Content-Type"] = "application/json";
      return fetch(url, { ...opts, headers, credentials: "include" });
    },
    [token]
  );

  const fetchAgencies = useCallback(async () => {
    setLoadError(null);
    try {
      const res = await apiFetch("/api/admin/agencies?limit=100");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const serverMsg = typeof data.error === "string" && data.error.trim() ? data.error : "";
        const hint =
          serverMsg ||
          (res.status === 502 || res.status === 503
            ? "Platform service unreachable from the app (check Railway: bff PLATFORM_SERVICE_URL, platform-service deploy, and shared JWT / INTERNAL_SERVICE_TOKEN)."
            : `Request failed (${res.status}).`);
        setLoadError(hint);
        toast.error(serverMsg || "Could not load partners.");
        setAgencies([]);
        return;
      }
      setAgencies(Array.isArray(data) ? data : data.items ?? []);
    } catch {
      setLoadError("Network error while loading partners.");
      toast.error("Could not load partners.");
      setAgencies([]);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    fetchAgencies();
  }, [fetchAgencies]);

  const startEditing = (a: Agency) => {
    setEditingId(a.id);
    setEditPartnerType(a.partnerType ?? "AGENCY");
    setEditPartnerStatus(a.partnerStatus ?? "active");
  };

  const cancelEditing = () => {
    setEditingId(null);
  };

  const handleSave = async (agencyId: string) => {
    setSaving(agencyId);
    try {
      const res = await apiFetch(`/api/admin/agencies/${agencyId}/partner`, {
        method: "PATCH",
        body: JSON.stringify({
          partnerType: editPartnerType,
          partnerStatus: editPartnerStatus,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data?.error ?? "Failed to save");
        return;
      }
      toast.success("Partner type updated");
      setEditingId(null);
      fetchAgencies();
    } catch {
      toast.error("Request failed");
    } finally {
      setSaving(null);
    }
  };

  const filteredAgencies = agencies.filter((a) => {
    const matchSearch =
      a.name.toLowerCase().includes(search.toLowerCase()) ||
      a.slug.toLowerCase().includes(search.toLowerCase());
    const matchType =
      filterType === "all" || (a.partnerType ?? "AGENCY") === filterType;
    const matchStatus =
      filterStatus === "all" || (a.partnerStatus ?? "active") === filterStatus;
    return matchSearch && matchType && matchStatus;
  });

  const typeCounts = agencies.reduce<Record<string, number>>((acc, a) => {
    const t = a.partnerType ?? "AGENCY";
    acc[t] = (acc[t] ?? 0) + 1;
    return acc;
  }, {});

  const statusCounts = agencies.reduce<Record<string, number>>((acc, a) => {
    const s = a.partnerStatus ?? "active";
    acc[s] = (acc[s] ?? 0) + 1;
    return acc;
  }, {});

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-3 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
          <span className="text-sm text-slate-500">Loading partner types...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Partner Types</h1>
        <p className="text-sm text-slate-500 mt-1">
          View and manage partner type classifications and statuses
        </p>
      </div>

      {loadError && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <p className="font-medium">Could not load partner data</p>
          <p className="mt-1 text-amber-900/90">{loadError}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void fetchAgencies();
            }}
            className="mt-3 px-3 py-1.5 rounded-lg bg-amber-700 text-white text-xs font-medium hover:bg-amber-800"
          >
            Retry
          </button>
        </div>
      )}

      {/* Stats cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {PARTNER_TYPE_OPTIONS.map((type) => {
          const colors = TYPE_COLORS[type];
          const info = PARTNER_TYPES[type.toLowerCase()];
          return (
            <button
              key={type}
              onClick={() => setFilterType(filterType === type ? "all" : type)}
              className={`rounded-xl border p-4 text-left transition-all ${
                filterType === type
                  ? "border-indigo-300 ring-2 ring-indigo-100"
                  : "border-slate-200 hover:border-slate-300"
              } bg-white`}
            >
              <div className="flex items-center gap-2 mb-1">
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${colors.bg} ${colors.text}`}>
                  {info?.label ?? type}
                </span>
              </div>
              <p className="text-2xl font-bold text-slate-900">{typeCounts[type] ?? 0}</p>
              <p className="text-xs text-slate-400 mt-0.5">{info?.description ?? type}</p>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search partners..."
          className="border border-slate-300 rounded-lg px-4 py-2.5 w-full md:w-72 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
        />
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="border border-slate-300 rounded-lg px-3 py-2.5 text-sm"
        >
          <option value="all">All statuses</option>
          {PARTNER_STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s.charAt(0).toUpperCase() + s.slice(1)} ({statusCounts[s] ?? 0})
            </option>
          ))}
        </select>
        {(filterType !== "all" || filterStatus !== "all") && (
          <button
            onClick={() => { setFilterType("all"); setFilterStatus("all"); }}
            className="text-xs text-indigo-600 hover:underline"
          >
            Clear filters
          </button>
        )}
        <span className="text-xs text-slate-400 ml-auto">
          {filteredAgencies.length} of {agencies.length} partners
        </span>
      </div>

      {/* Partner list */}
      <section className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        {filteredAgencies.length === 0 ? (
          <div className="p-12 text-center">
            <div className="text-4xl mb-3">🏷️</div>
            <p className="text-slate-500 font-medium">
              {agencies.length === 0
                ? "No partners yet"
                : "No partners match your filters"}
            </p>
            <p className="text-sm text-slate-400 mt-1">
              {agencies.length === 0
                ? "Create partners from the Partners page first."
                : "Try adjusting your search or filters."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {/* Table header */}
            <div className="px-5 py-3 bg-slate-50 hidden md:grid grid-cols-12 gap-4 text-xs font-medium text-slate-500 uppercase tracking-wider">
              <div className="col-span-4">Partner</div>
              <div className="col-span-2">Partner Type</div>
              <div className="col-span-2">Status</div>
              <div className="col-span-2">Plan</div>
              <div className="col-span-2 text-right">Actions</div>
            </div>

            {filteredAgencies.map((a) => {
              const typeKey = a.partnerType ?? "AGENCY";
              const statusKey = a.partnerStatus ?? "active";
              const typeColor = TYPE_COLORS[typeKey] ?? TYPE_COLORS.AGENCY;
              const statusColor = STATUS_COLORS[statusKey] ?? STATUS_COLORS.active;
              const isEditing = editingId === a.id;
              const isSaving = saving === a.id;

              return (
                <div key={a.id} className="hover:bg-slate-50/50 transition-colors">
                  {!isEditing ? (
                    <div className="px-5 py-4 md:grid grid-cols-12 gap-4 items-center">
                      {/* Partner info */}
                      <div className="col-span-4 flex items-center gap-3 min-w-0 mb-2 md:mb-0">
                        <div
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-white font-bold text-sm shrink-0"
                          style={{
                            backgroundColor: `hsl(${a.name.charCodeAt(0) * 7}, 50%, 55%)`,
                          }}
                        >
                          {a.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate text-sm">{a.name}</p>
                          <p className="text-xs text-slate-400 font-mono truncate">{a.slug}</p>
                        </div>
                      </div>

                      {/* Partner type badge */}
                      <div className="col-span-2 mb-2 md:mb-0">
                        <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium ${typeColor.bg} ${typeColor.text}`}>
                          {PARTNER_TYPES[typeKey.toLowerCase()]?.label ?? typeKey}
                        </span>
                      </div>

                      {/* Status badge */}
                      <div className="col-span-2 mb-2 md:mb-0">
                        <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium ${statusColor.bg} ${statusColor.text}`}>
                          {statusKey.charAt(0).toUpperCase() + statusKey.slice(1)}
                        </span>
                      </div>

                      {/* Plan */}
                      <div className="col-span-2 mb-2 md:mb-0">
                        <span className="text-sm text-slate-600 capitalize">{a.plan}</span>
                        <p className="text-xs text-slate-400">{a._count.users} users · {a._count.clients} brands</p>
                      </div>

                      {/* Actions */}
                      <div className="col-span-2 flex justify-end">
                        <button
                          onClick={() => startEditing(a)}
                          className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
                        >
                          Change type
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="px-5 py-4 bg-indigo-50/30 border-l-2 border-indigo-400">
                      <div className="flex items-center gap-3 mb-3">
                        <div
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-white font-bold text-sm shrink-0"
                          style={{
                            backgroundColor: `hsl(${a.name.charCodeAt(0) * 7}, 50%, 55%)`,
                          }}
                        >
                          {a.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900 text-sm">{a.name}</p>
                          <p className="text-xs text-slate-400 font-mono">{a.slug}</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-4 items-end">
                        <div>
                          <label className="block text-xs text-slate-500 mb-1">Partner type</label>
                          <select
                            value={editPartnerType}
                            onChange={(e) => setEditPartnerType(e.target.value)}
                            className="border border-slate-300 rounded-lg px-3 py-1.5 w-40 text-sm bg-white"
                          >
                            {PARTNER_TYPE_OPTIONS.map((type) => (
                              <option key={type} value={type}>
                                {PARTNER_TYPES[type.toLowerCase()]?.label ?? type}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs text-slate-500 mb-1">Partner status</label>
                          <select
                            value={editPartnerStatus}
                            onChange={(e) => setEditPartnerStatus(e.target.value)}
                            className="border border-slate-300 rounded-lg px-3 py-1.5 w-36 text-sm bg-white"
                          >
                            {PARTNER_STATUS_OPTIONS.map((s) => (
                              <option key={s} value={s}>
                                {s.charAt(0).toUpperCase() + s.slice(1)}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleSave(a.id)}
                            disabled={isSaving}
                            className="px-4 py-1.5 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                          >
                            {isSaving ? "Saving..." : "Save"}
                          </button>
                          <button
                            onClick={cancelEditing}
                            className="px-3 py-1.5 text-slate-500 text-sm hover:text-slate-700"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                      {editPartnerType !== (a.partnerType ?? "AGENCY") && (
                        <p className="text-xs text-slate-500 mt-2">
                          Changing from{" "}
                          <span className="font-medium">{PARTNER_TYPES[(a.partnerType ?? "AGENCY").toLowerCase()]?.label ?? a.partnerType}</span>
                          {" "}to{" "}
                          <span className="font-medium">{PARTNER_TYPES[editPartnerType.toLowerCase()]?.label ?? editPartnerType}</span>
                          {editPartnerType === "RESELLER" && " — this will auto-enable the Own API Keys feature flag."}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Legend */}
      <div className="mt-6 bg-white rounded-xl border border-slate-200 p-5">
        <h3 className="text-sm font-semibold text-slate-800 mb-3">Partner type reference</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {Object.entries(PARTNER_TYPES).map(([key, info]) => {
            const colors = TYPE_COLORS[key.toUpperCase()] ?? TYPE_COLORS.AGENCY;
            return (
              <div key={key} className="flex items-start gap-3">
                <span className={`px-2.5 py-1 rounded-full text-xs font-medium shrink-0 mt-0.5 ${colors.bg} ${colors.text}`}>
                  {info.label}
                </span>
                <p className="text-sm text-slate-500">{info.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
