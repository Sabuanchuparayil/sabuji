"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ClientListSkeleton } from "@/components/ui/Skeleton";
import { useDashboardFetch } from "../DashboardTokenProvider";

interface Client {
  id: string;
  businessName: string;
  industry: string;
  createdAt: string;
  healthScore?: number;
  marketingStrategy?: { id: string } | null;
  agency?: { id: string; name: string; slug: string };
  _count: {
    campaigns: number;
    contentCalendar: number;
  };
}

export default function ClientsPage() {
  const apiFetch = useDashboardFetch();
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    fetchClients();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchClients = async () => {
    try {
      const response = await apiFetch("/api/clients");
      if (!response.ok) {
        if (response.status === 401) {
          router.push("/auth/login");
          return;
        }
        if (response.status === 503) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.error || "Clients service unavailable. Start it with: npm run dev:clients");
        }
        throw new Error("Failed to fetch clients");
      }
      const data = await response.json();
      setClients(data);
    } catch (err) {
      console.error("Error fetching clients:", err);
      setClients([]);
      setError(err instanceof Error ? err.message : "Failed to fetch clients");
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <ClientListSkeleton />;

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center p-6 bg-amber-50 border border-amber-200 rounded-xl max-w-md">
          <p className="text-amber-800 font-medium">{error}</p>
          <p className="text-sm text-amber-700 mt-2">Start the backend in another terminal: <code className="bg-amber-100 px-1 rounded">npm run dev:platform</code> and <code className="bg-amber-100 px-1 rounded">npm run dev:clients</code></p>
          <button
            type="button"
            onClick={() => { setError(null); setLoading(true); fetchClients(); }}
            className="mt-4 px-4 py-2 bg-amber-600 text-white rounded-lg font-medium hover:bg-amber-700"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const totalCampaigns = clients.reduce((sum, c) => sum + c._count.campaigns, 0);
  const totalContent = clients.reduce((sum, c) => sum + c._count.contentCalendar, 0);

  return (
    <div className="min-h-screen bg-slate-50 p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold text-slate-900">Clients</h1>
          <Link
            href="/onboarding/new-client"
            className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 shadow-sm"
            data-tour="create-client"
          >
            Create New Client
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
            <h3 className="text-sm font-medium text-slate-500 mb-2">Total Clients</h3>
            <p className="text-3xl font-bold text-slate-900">{clients.length}</p>
          </div>
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
            <h3 className="text-sm font-medium text-slate-500 mb-2">Total Campaigns</h3>
            <p className="text-3xl font-bold text-slate-900">{totalCampaigns}</p>
          </div>
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
            <h3 className="text-sm font-medium text-slate-500 mb-2">Content Items</h3>
            <p className="text-3xl font-bold text-slate-900">{totalContent}</p>
          </div>
        </div>

        {clients.length === 0 ? (
          <div className="bg-white p-12 rounded-2xl border border-slate-200/80 shadow-sm text-center">
            <p className="text-slate-600 mb-4">No clients yet. Create your first client to get started.</p>
            <Link
              href="/onboarding/new-client"
              className="inline-block px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700"
            >
              Create Client
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {clients.map((client, i) => (
              <Link
                key={client.id}
                href={`/dashboard/${client.id}`}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md hover:border-slate-300/80 transition-all overflow-hidden group"
                data-tour={i === 0 ? "client-card" : undefined}
              >
                <div className="aspect-video relative bg-slate-100">
                  <Image
                    src="/images/placeholder-card.svg"
                    alt=""
                    fill
                    className="object-cover group-hover:scale-105 transition-transform duration-200"
                    sizes="(max-width: 768px) 100vw, 33vw"
                  />
                </div>
                <div className="p-5">
                  <h2 className="text-lg font-semibold text-slate-900 mb-1 group-hover:text-indigo-600 transition-colors">
                    {client.businessName}
                  </h2>
                  <p className="text-sm text-slate-500 mb-3">{client.industry}</p>
                  {client.agency && (
                    <p className="text-xs text-slate-400 mb-2">Agency: {client.agency.name}</p>
                  )}
                  <div className="flex justify-between text-sm text-slate-600">
                    <span>{client._count.campaigns} campaigns</span>
                    <span>{client._count.contentCalendar} posts</span>
                  </div>
                  <div className="mt-4 pt-4 border-t border-slate-100 flex justify-between items-center">
                    {client.marketingStrategy && (
                      <span className="text-xs font-medium text-emerald-600">Strategy Ready</span>
                    )}
                    {typeof client.healthScore === 'number' && (
                      <span className={`text-xs font-semibold ${
                        client.healthScore >= 70 ? 'text-emerald-600' : client.healthScore >= 50 ? 'text-amber-600' : 'text-red-600'
                      }`}>
                        {client.healthScore}% health
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
