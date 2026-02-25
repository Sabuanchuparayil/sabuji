"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { messageFromApi } from "@/lib/errors";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";

const ROLES = [
  { value: "CLIENT_VIEWER", label: "Viewer" },
  { value: "CLIENT_EDITOR", label: "Editor" },
  { value: "CLIENT_ADMIN", label: "Admin" },
];

interface Stakeholder {
  id: string;
  userId: string;
  email: string;
  name: string;
  role: string;
}

export default function StakeholdersPage() {
  const apiFetch = useDashboardFetch();
  const params = useParams();
  const clientId = params.clientId as string;
  const [list, setList] = useState<Stakeholder[]>([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("CLIENT_VIEWER");
  const [inviting, setInviting] = useState(false);
  const [inviteLink, setInviteLink] = useState<string | null>(null);

  const fetchList = () => {
    apiFetch(`/api/portal/clients/${clientId}/stakeholders`)
      .then((r) => r.json())
      .then(setList)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchList();
  }, [clientId]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setInviting(true);
    setInviteLink(null);
    try {
      const res = await apiFetch(`/api/portal/clients/${clientId}/stakeholders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), role: inviteRole }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(messageFromApi(res.status, data?.error));
        return;
      }
      setInviteLink(data.inviteLink);
      setEmail("");
      fetchList();
    } finally {
      setInviting(false);
    }
  };

  const handleRemove = async (id: string) => {
    if (!confirm("Remove this stakeholder?")) return;
    await apiFetch(`/api/portal/clients/${clientId}/stakeholders/${id}`, { method: "DELETE" });
    fetchList();
  };

  if (loading) {
    return <div className="text-gray-500">Loading…</div>;
  }

  return (
    <div className="max-w-2xl">
      <h2 className="text-lg font-semibold text-gray-900 mb-4">Brand Team</h2>
      <p className="text-gray-600 mb-6">Invite team members to access this Brand Portal. They will receive a link to sign up.</p>

      <form onSubmit={handleInvite} className="mb-8 p-4 bg-white rounded-lg border border-gray-200 space-y-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            required
            placeholder="colleague@company.com"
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
          {inviting ? "Creating invite…" : "Send invite"}
        </button>
        {inviteLink && (
          <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
            <p className="text-sm font-medium text-green-800 mb-1">Invite link created. Share this link:</p>
            <input
              type="text"
              readOnly
              value={inviteLink}
              className="w-full px-2 py-1 text-sm border border-green-300 rounded bg-white"
            />
          </div>
        )}
      </form>

      <ul className="space-y-3">
        {list.map((s) => (
          <li key={s.id} className="p-4 bg-white rounded-lg border border-gray-200 flex justify-between items-center">
            <div>
              <p className="font-medium text-gray-900">{s.name || s.email}</p>
              <p className="text-sm text-gray-600">{s.email}</p>
              <p className="text-xs text-gray-500 capitalize">{s.role.replace("CLIENT_", "").toLowerCase()}</p>
            </div>
            <button
              type="button"
              onClick={() => handleRemove(s.id)}
              className="text-sm text-red-600 hover:underline"
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
