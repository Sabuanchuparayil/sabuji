"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { canManageAgencyUsers, hasUiPermission } from "@/lib/agency-rbac";
import { useDashboardFetch, useDashboardToken } from "../DashboardTokenProvider";
import { messageFromApi } from "@/lib/errors";

const ROLES = [
  { value: "AGENCY_VIEWER", label: "Viewer" },
  { value: "AGENCY_EDITOR", label: "Editor" },
  { value: "AGENCY_ADMIN", label: "Admin" },
  { value: "AGENCY_SUPER_ADMIN", label: "Super Admin" },
];

interface UserRow {
  id: string;
  email: string;
  name: string;
  agencyRole: string;
  createdAt: string;
}

interface InviteRow {
  id: string;
  email: string;
  agencyRole: string;
  expiresAt: string;
}

function parseJwtPermissions(token: string): string[] {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return [];
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const payload = JSON.parse(atob(padded));
    return Array.isArray(payload.permissions) ? payload.permissions : [];
  } catch {
    return [];
  }
}

export default function TeamPage() {
  const apiFetch = useDashboardFetch();
  const token = useDashboardToken();
  const permissions = parseJwtPermissions(token);
  const router = useRouter();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [invites, setInvites] = useState<InviteRow[]>([]);
  const [agencyRole, setAgencyRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("AGENCY_VIEWER");
  const [inviting, setInviting] = useState(false);
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [teamAccessError, setTeamAccessError] = useState<string | null>(null);

  useEffect(() => {
    const mePromise = apiFetch("/api/agency/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const role = data?.agencyRole ?? null;
        setAgencyRole(role);
        return role;
      })
      .catch((err) => {
        console.error('[Team] me fetch error:', err);
        return null;
      });

    const usersPromise = apiFetch("/api/agency/users")
      .then((r) => {
        if (r.status === 401 || r.status === 403) {
          return { failed: r.status };
        }
        return r.json();
      })
      .catch(() => ({ failed: true }));

    Promise.all([mePromise, usersPromise]).then(([role, usersResult]) => {
      if (usersResult && typeof usersResult === "object" && "failed" in usersResult) {
        if (!role) {
          setForbidden(true);
        } else if (usersResult.failed === 403) {
          setTeamAccessError("You can open Team Hub, but your current role cannot view team members.");
        } else {
          setTeamAccessError("Could not load team members. You may have limited access with your current role.");
        }
      } else {
        setUsers(Array.isArray(usersResult) ? usersResult : []);
      }
      setLoading(false);
    });

    apiFetch("/api/agency/invites")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setInvites(Array.isArray(data) ? data : []))
      .catch((err) => {
        setTeamAccessError((prev) => prev ?? "Some team actions are restricted by your current role.");
        console.error('[Team] invites fetch error:', err);
      });
  }, [router, apiFetch]);

  const canInvite = Boolean(
    (agencyRole && canManageAgencyUsers(agencyRole as "AGENCY_SUPER_ADMIN" | "AGENCY_ADMIN" | "AGENCY_EDITOR" | "AGENCY_VIEWER")) ||
    hasUiPermission(permissions, "team.invite")
  );
  const hasPermission = (permission: "clients.view" | "settings.billing" | "creatives.view") =>
    hasUiPermission(permissions, permission);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !canInvite) return;
    setInviting(true);
    setInviteLink(null);
    try {
      const res = await apiFetch("/api/agency/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), agencyRole: inviteRole }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(messageFromApi(res.status, data?.error));
        return;
      }
      setInviteLink(data.inviteLink);
      setEmail("");
      setInvites((prev) => [data.invite, ...prev]);
    } finally {
      setInviting(false);
    }
  };

  if (loading) {
    return <div className="p-6 text-gray-500">Loading…</div>;
  }

  if (forbidden) {
    return (
      <div className="p-6 max-w-xl">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Team</h1>
        <p className="text-gray-600">You don’t have permission to view or manage the team. Ask an Admin or Super Admin for access.</p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-3xl">
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Team Hub</h1>
      <p className="text-gray-600 mb-6">
        Manage partner workspace users. Admins and Super Admins can invite teammates. Role changes for existing users are handled by an admin via the platform team — contact support if you need a role updated.
      </p>
      <div className="mb-6 grid grid-cols-1 sm:grid-cols-2 gap-px rounded-xl border border-gray-200 bg-gray-200 overflow-hidden">
        {hasPermission("clients.view") && (
          <a href="/dashboard/clients" className="bg-white p-3 hover:bg-gray-50 transition-colors">
            <p className="text-sm font-semibold text-gray-900">Brand Management</p>
            <p className="text-xs text-gray-500 mt-1">Manage all brands and operations.</p>
          </a>
        )}
        <a href="/dashboard/settings" className="bg-white p-3 hover:bg-gray-50 transition-colors">
          <p className="text-sm font-semibold text-gray-900">Settings & Security</p>
          <p className="text-xs text-gray-500 mt-1">Profile, password, and workspace controls.</p>
        </a>
        {hasPermission("settings.billing") && (
          <a href="/dashboard/usage" className="bg-white p-3 hover:bg-gray-50 transition-colors">
            <p className="text-sm font-semibold text-gray-900">Credits & Plans</p>
            <p className="text-xs text-gray-500 mt-1">Track usage and manage subscriptions.</p>
          </a>
        )}
        {hasPermission("creatives.view") && (
          <a href="/dashboard/library" className="bg-white p-3 hover:bg-gray-50 transition-colors">
            <p className="text-sm font-semibold text-gray-900">Media Library</p>
            <p className="text-xs text-gray-500 mt-1">Manage creatives and file assets.</p>
          </a>
        )}
      </div>
      {teamAccessError && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          {teamAccessError}
        </div>
      )}

      {canInvite && (
        <form onSubmit={handleInvite} className="mb-8 p-4 bg-white rounded-lg border border-gray-200 space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              required
              placeholder="teammate@company.com"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              {ROLES.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </div>
          <button type="submit" disabled={inviting} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
            {inviting ? "Creating invite…" : "Create invite link"}
          </button>
          {inviteLink && (
            <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-sm font-medium text-green-800 mb-1">Share this link:</p>
              <input type="text" readOnly value={inviteLink} className="w-full px-2 py-1 text-sm border border-green-300 rounded bg-white" />
            </div>
          )}
        </form>
      )}

      <h2 className="font-semibold text-gray-900 mb-2">Users</h2>
      <ul className="space-y-2 mb-6">
        {users.filter((u): u is NonNullable<typeof u> => u != null).map((u) => (
          <li key={u.id} className="flex justify-between items-center p-3 bg-white rounded-lg border border-gray-200">
            <div>
              <p className="font-medium text-gray-900">{u?.name ?? u?.email ?? ''}</p>
              <p className="text-sm text-gray-600">{u?.email ?? ''} · {u?.agencyRole?.replace("AGENCY_", "").replace("_", " ") ?? "—"}</p>
            </div>
          </li>
        ))}
      </ul>

      {invites.length > 0 && (
        <>
          <h2 className="font-semibold text-gray-900 mb-2">Pending invites</h2>
          <ul className="space-y-2">
            {invites.map((i) => (
              <li key={i.id} className="p-3 bg-amber-50 rounded-lg text-sm text-amber-800">
                {i.email} · {i.agencyRole?.replace("AGENCY_", "").replace("_", " ")} · expires {new Date(i.expiresAt).toLocaleDateString()}
              </li>
            ))}
          </ul>
        </>
      )}

      {!canInvite && (
        <p className="text-gray-500">You don’t have permission to invite new users. Ask an Admin or Super Admin.</p>
      )}
    </div>
  );
}
