"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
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
        toast.error("Platform administrator only.");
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
    } catch {
      toast.error("Failed to load users.");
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
      toast.error("Name, email, and password (min 8 characters) are required.");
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
        toast.error(messageFromApi(res.status, data?.error));
        return;
      }
      toast.success("User created");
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
      toast.error(messageFromApi(res.status, data?.error));
      return;
    }
    toast.success("Updated");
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
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase text-slate-500">
                <th className="px-4 py-2">Name</th>
                <th className="px-4 py-2">Email</th>
                <th className="px-4 py-2">Role</th>
                <th className="px-4 py-2">Change role</th>
              </tr>
            </thead>
            <tbody>
              {items.map((u) => (
                <tr key={u.id} className="border-b border-slate-100">
                  <td className="px-4 py-2 font-medium text-slate-900">{u.name}</td>
                  <td className="px-4 py-2">{u.email}</td>
                  <td className="px-4 py-2 font-mono text-xs">{u.agencyRole}</td>
                  <td className="px-4 py-2">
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
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!loading && items.length === 0 && <p className="p-6 text-center text-slate-500">No platform users yet.</p>}
      </section>
    </div>
  );
}
