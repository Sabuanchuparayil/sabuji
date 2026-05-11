"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";
import { notify } from "@/lib/notify";
import { useAdminToken } from "@/app/admin/AdminTokenProvider";
import {
  canManagePulseLeads,
  canViewPulseLeads,
  decodeJwtPayload,
} from "@/lib/jwt-payload-client";
import { messageFromApi } from "@/lib/errors";
import type { ResponsiveTableColumn } from "@/components/ui/ResponsiveTable";
import { ResponsiveTable } from "@/components/ui/ResponsiveTable";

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
    [token],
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
        notify.error("You don't have access to Pulse leads.");
        setItems([]);
        return;
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, data?.error));
        return;
      }
      const data = await res.json();
      const list = Array.isArray(data.items) ? data.items : [];
      setItems(list);
      setTotal(typeof data.total === "number" ? data.total : list.length);
    } catch {
      notify.error("Failed to load leads.");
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
      () => notify.success("Signup link copied — share it with the prospect."),
      () => notify.error("Could not copy. Copy the URL manually."),
    );
  };

  const patchLead = useCallback(
    async (id: string, body: Record<string, unknown>) => {
      if (!canManage) return;
      const res = await apiFetch(`/api/pulse-leads/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, data?.error));
        return;
      }
      notify.success("Updated");
      void load();
    },
    [apiFetch, canManage, load],
  );

  const leadColumns = useMemo<ResponsiveTableColumn<Lead>[]>(() => {
    const base: ResponsiveTableColumn<Lead>[] = [
      {
        key: "business",
        header: "Business",
        render: (row) => (
          <div>
            <div className="font-medium text-slate-900">{row.businessName}</div>
            <div className="text-xs text-slate-500">{row.name}</div>
          </div>
        ),
      },
      {
        key: "contact",
        header: "Contact",
        render: (row) => (
          <div>
            <div>{row.email}</div>
            <div className="text-xs text-slate-500">{row.phone}</div>
          </div>
        ),
      },
      {
        key: "emailVerified",
        header: "Email ✓",
        render: (row) => (row.emailVerifiedAt ? "Yes" : "No"),
      },
      {
        key: "wa",
        header: "WA",
        render: (row) => (row.phoneConfirmed ? "Yes" : "No"),
      },
      {
        key: "status",
        header: "Status",
        render: (row) => <span className="font-mono text-xs">{row.status}</span>,
      },
      { key: "industry", header: "Industry", render: (row) => row.industry },
      {
        key: "type",
        header: "Type",
        render: (row) => (
          <span className="text-xs">
            {row.businessType === "agency"
              ? "Agency"
              : row.businessType === "business_owner"
                ? "Business Owner"
                : "—"}
          </span>
        ),
      },
      {
        key: "created",
        header: "Created",
        render: (row) => <span className="text-xs text-slate-600">{new Date(row.createdAt).toLocaleString()}</span>,
      },
    ];

    if (canManage) {
      base.push(
        {
          key: "actions",
          header: "Actions",
          render: (row) => (
            <div className="space-y-2">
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
            </div>
          ),
        },
        {
          key: "share",
          header: "Share link",
          render: (row) =>
            row.magicToken && row.status === "approved" ? (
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
            ),
        },
      );
    }

    return base;
  }, [canManage, notesDraft, patchLead]);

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
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-2 md:p-1">
          <ResponsiveTable<Lead>
            rows={items}
            rowKey={(r) => r.id}
            empty={<span className="text-slate-500">No leads match.</span>}
            columns={leadColumns}
          />
        </div>
      )}
    </div>
  );
}
