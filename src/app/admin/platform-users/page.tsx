"use client";

import { useCallback, useEffect, useState } from "react";
import { notify } from "@/lib/notify";
import { ResponsiveTable } from "@/components/ui/ResponsiveTable";
import { useAdminToken } from "@/app/admin/AdminTokenProvider";
import { decodeJwtPayload, isPlatformSuperAdmin } from "@/lib/jwt-payload-client";
import { messageFromApi } from "@/lib/errors";

type PlatformUser = {
  id: string;
  email: string;
  name: string;
  agencyRole: string;
  createdAt?: string;
};

const ROLES = ["PLATFORM_ADMIN", "PLATFORM_SUPPORT", "PLATFORM_OPERATIONS"] as const;

export default function PlatformUsersAdminPage() {
  const token = useAdminToken();
  const payload = token ? decodeJwtPayload(token) : null;
  const allowed = isPlatformSuperAdmin(payload);

  const [items, setItems] = useState<PlatformUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agencyRole, setAgencyRole] = useState<string>("PLATFORM_SUPPORT");
  const [creating, setCreating] = useState(false);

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
    if (!token || !allowed) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch("/api/admin/platform-staff");
      if (res.status === 403) {
        notify.error("Platform administrator only.");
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
    } catch {
      notify.error("Failed to load users.");
    } finally {
      setLoading(false);
    }
  }, [apiFetch, token, allowed]);

  useEffect(() => {
    void load();
  }, [load]);

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || password.length < 8) {
      notify.error("Name, email, and password (min 8 characters) are required.");
      return;
    }
    setCreating(true);
    try {
      const res = await apiFetch("/api/admin/platform-staff", {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), email: email.trim().toLowerCase(), password, agencyRole }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, data?.error));
        return;
      }
      notify.success("User created");
      setName("");
      setEmail("");
      setPassword("");
      void load();
    } finally {
      setCreating(false);
    }
  };

  const updateRole = async (id: string, next: string) => {
    const res = await apiFetch(`/api/admin/platform-staff/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ agencyRole: next }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      notify.error(messageFromApi(res.status, data?.error));
      return;
    }
    notify.success("Updated");
    void load();
  };

  if (!allowed) {
    return (
      <div className="p-8 max-w-3xl">
        <h1 className="text-xl font-semibold text-slate-900">Platform users</h1>
        <p className="text-slate-600 mt-2">Only the platform administrator role can manage platform staff accounts.</p>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold text-slate-900">Platform users</h1>
      <p className="text-sm text-slate-500 mt-1 mb-6">Create and assign roles for Sabuji platform staff (no agency).</p>

      <section className="bg-white rounded-xl border border-slate-200 p-6 mb-8 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900 mb-4">Invite platform staff</h2>
        <form onSubmit={createUser} className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-600 mb-1">Name</label>
            <input className="w-full border rounded-lg px-3 py-2 text-sm" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <label className="block text-xs text-slate-600 mb-1">Email</label>
            <input type="email" className="w-full border rounded-lg px-3 py-2 text-sm" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div>
            <label className="block text-xs text-slate-600 mb-1">Password</label>
            <input type="password" className="w-full border rounded-lg px-3 py-2 text-sm" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
          </div>
          <div>
            <label className="block text-xs text-slate-600 mb-1">Role</label>
            <select className="w-full border rounded-lg px-3 py-2 text-sm" value={agencyRole} onChange={(e) => setAgencyRole(e.target.value)}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <button type="submit" disabled={creating} className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50">
              {creating ? "Creating…" : "Create user"}
            </button>
          </div>
        </form>
      </section>

      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900 p-4 border-b border-slate-100">Existing accounts</h2>
        {loading ? (
          <p className="p-6 text-slate-500">Loading…</p>
        ) : (
          <div className="p-4">
            <ResponsiveTable<PlatformUser>
              rows={items}
              rowKey={(u) => u.id}
              empty={<span className="text-slate-500">No platform users yet.</span>}
              columns={[
                {
                  key: "name",
                  header: "Name",
                  render: (u) => <span className="font-medium text-slate-900">{u.name}</span>,
                },
                { key: "email", header: "Email", render: (u) => u.email },
                {
                  key: "role",
                  header: "Role",
                  render: (u) => <span className="font-mono text-xs">{u.agencyRole}</span>,
                },
                {
                  key: "change",
                  header: "Change role",
                  render: (u) => (
                    <select
                      className="border rounded px-2 py-1 text-xs"
                      value={u.agencyRole}
                      onChange={(e) => void updateRole(u.id, e.target.value)}
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  ),
                },
              ]}
            />
          </div>
        )}
      </section>
    </div>
  );
}
