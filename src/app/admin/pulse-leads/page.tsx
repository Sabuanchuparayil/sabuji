"use client";

import { useCallback, useEffect, useState } from "react";
import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";
import { toast } from "sonner";
import { useAdminToken } from "@/app/admin/AdminTokenProvider";
import {
  canManagePulseLeads,
  canViewPulseLeads,
  decodeJwtPayload,
} from "@/lib/jwt-payload-client";
import { messageFromApi } from "@/lib/errors";

type Lead = {
  id: string;
  name: string;
  email: string;
  phone: string;
  phoneConfirmed: boolean;
  businessName: string;
  websiteUrl: string | null;
  socialUrl: string | null;
  industry: string;
  country: string;
  businessType: string;
  status: string;
  agentName: string;
  sessionId: string;
  magicToken: string | null;
  emailVerifiedAt: string | null;
  registeredAt: string | null;
  adminNotes: string | null;
  createdAt: string;
};

export default function PulseLeadsAdminPage() {
  const token = useAdminToken();
  const payload = token ? decodeJwtPayload(token) : null;
  const canView = canViewPulseLeads(payload);
  const canManage = canManagePulseLeads(payload);

  const [items, setItems] = useState<Lead[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});

  const apiFetch = useCallback(
    async (path: string, opts?: RequestInit) => {
      const headers: Record<string, string> = {
        Authorization: `Bearer ${token}`,
        ...(opts?.headers as Record<string, string> | undefined),
      };
      if (opts?.body) headers["Content-Type"] = "application/json";
      return fetch(path, { ...opts, headers, credentials: "include" });
    },
    [token]
  );

  const load = useCallback(async () => {
    if (!token || !canView) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const q = new URLSearchParams({ page: "1", limit: "100" });
      if (statusFilter) q.set("status", statusFilter);
      const res = await apiFetch(`/api/pulse-leads?${q}`);
      if (res.status === 403) {
        toast.error("You don't have access to Pulse leads.");
        setItems([]);
        return;
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(messageFromApi(res.status, data?.error));
        return;
      }
      const data = await res.json();
      const list = Array.isArray(data.items) ? data.items : [];
      setItems(list);
      setTotal(typeof data.total === "number" ? data.total : list.length);
    } catch {
      toast.error("Failed to load leads.");
    } finally {
      setLoading(false);
    }
  }, [apiFetch, token, canView, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const copySignupLink = (magicToken: string) => {
    const url = `${CANONICAL_SITE_ORIGIN}/auth/signup?pulseLead=${encodeURIComponent(magicToken)}`;
    void navigator.clipboard.writeText(url).then(
      () => toast.success("Signup link copied — share it with the prospect."),
      () => toast.error("Could not copy. Copy the URL manually.")
    );
  };

  const patchLead = async (id: string, body: Record<string, unknown>) => {
    if (!canManage) return;
    const res = await apiFetch(`/api/pulse-leads/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast.error(messageFromApi(res.status, data?.error));
      return;
    }
    toast.success("Updated");
    void load();
  };

  if (!canView) {
    return (
      <div className="p-8 max-w-3xl">
        <h1 className="text-xl font-semibold text-slate-900">Pulse leads</h1>
        <p className="text-slate-600 mt-2">You don&apos;t have permission to view Pulse leads.</p>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Pulse leads</h1>
          <p className="text-sm text-slate-500 mt-1">Chatbot sign-ups and review workflow ({total} total)</p>
        </div>
        <div className="flex gap-2 items-center">
          <label className="text-sm text-slate-600">
            Status
            <select
              className="ml-2 border rounded-lg px-2 py-1.5 text-sm"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All</option>
              <option value="pending">pending</option>
              <option value="confirmed">confirmed</option>
              <option value="approved">approved</option>
              <option value="rejected">rejected</option>
              <option value="link_sent">link_sent</option>
              <option value="registered">registered</option>
            </select>
          </label>
          <button type="button" onClick={() => void load()} className="px-3 py-1.5 text-sm bg-slate-100 rounded-lg hover:bg-slate-200">
            Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-slate-500">Loading…</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase text-slate-500">
                <th className="px-3 py-2">Business</th>
                <th className="px-3 py-2">Contact</th>
                <th className="px-3 py-2">Email ✓</th>
                <th className="px-3 py-2">WA</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Industry</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2">Created</th>
                {canManage && <th className="px-3 py-2">Actions</th>}
                {canManage && <th className="px-3 py-2">Share link</th>}
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.id} className="border-b border-slate-100 align-top">
                  <td className="px-3 py-2">
                    <div className="font-medium text-slate-900">{row.businessName}</div>
                    <div className="text-xs text-slate-500">{row.name}</div>
                  </td>
                  <td className="px-3 py-2">
                    <div>{row.email}</div>
                    <div className="text-xs text-slate-500">{row.phone}</div>
                  </td>
                  <td className="px-3 py-2">{row.emailVerifiedAt ? "Yes" : "No"}</td>
                  <td className="px-3 py-2">{row.phoneConfirmed ? "Yes" : "No"}</td>
                  <td className="px-3 py-2 font-mono text-xs">{row.status}</td>
                  <td className="px-3 py-2">{row.industry}</td>
                  <td className="px-3 py-2 text-xs">{row.businessType === "agency" ? "Agency" : row.businessType === "business_owner" ? "Business Owner" : "—"}</td>
                  <td className="px-3 py-2 text-xs text-slate-600">{new Date(row.createdAt).toLocaleString()}</td>
                  {canManage && (
                    <td className="px-3 py-2 space-y-2">
                      <div className="flex flex-wrap gap-1">
                        {row.status !== "approved" && row.status !== "registered" && (
                          <button
                            type="button"
                            className="text-xs px-2 py-1 rounded bg-emerald-600 text-white hover:bg-emerald-700"
                            onClick={() => void patchLead(row.id, { status: "approved", generateToken: true })}
                          >
                            Approve + token
                          </button>
                        )}
                        {row.status !== "rejected" && row.status !== "registered" && (
                          <button
                            type="button"
                            className="text-xs px-2 py-1 rounded bg-slate-200 text-slate-800 hover:bg-slate-300"
                            onClick={() => void patchLead(row.id, { status: "rejected" })}
                          >
                            Reject
                          </button>
                        )}
                        {row.status === "approved" && (
                          <>
                            <button
                              type="button"
                              className="text-xs px-2 py-1 rounded bg-indigo-600 text-white hover:bg-indigo-700"
                              onClick={() => void patchLead(row.id, { resendEmail: true })}
                            >
                              Resend email
                            </button>
                            <button
                              type="button"
                              className="text-xs px-2 py-1 rounded bg-slate-200 text-slate-800 hover:bg-slate-300"
                              onClick={() => void patchLead(row.id, { status: "link_sent" })}
                            >
                              Mark link sent
                            </button>
                          </>
                        )}
                      </div>
                      <textarea
                        className="w-full min-w-[180px] text-xs border rounded px-2 py-1"
                        placeholder="Internal notes"
                        rows={2}
                        value={notesDraft[row.id] ?? row.adminNotes ?? ""}
                        onChange={(e) => setNotesDraft((d) => ({ ...d, [row.id]: e.target.value }))}
                      />
                      <button
                        type="button"
                        className="text-xs text-indigo-600 hover:underline"
                        onClick={() => void patchLead(row.id, { adminNotes: notesDraft[row.id] ?? "" })}
                      >
                        Save notes
                      </button>
                    </td>
                  )}
                  {canManage && (
                    <td className="px-3 py-2 align-top">
                      {row.magicToken && row.status === "approved" ? (
                        <button
                          type="button"
                          className="text-xs px-2 py-1.5 rounded border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                          onClick={() => copySignupLink(row.magicToken!)}
                        >
                          Copy signup link
                        </button>
                      ) : row.status === "registered" ? (
                        <span className="text-xs text-slate-500">Account created</span>
                      ) : (
                        <span className="text-xs text-slate-400">Approve first</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {items.length === 0 && <p className="p-6 text-center text-slate-500">No leads match.</p>}
        </div>
      )}
    </div>
  );
}
