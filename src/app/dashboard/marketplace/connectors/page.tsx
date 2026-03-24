"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";

interface Client {
  id: string;
  businessName: string;
}

interface MarketplaceInfo {
  id: string;
  name: string;
  regions: string[];
  status: string;
}

interface Connection {
  id: string;
  marketplace: string;
  clientId: string;
  status: string;
  createdAt: string;
}

export default function MarketplaceConnectorsPage() {
  const apiFetch = useDashboardFetch();
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  const [marketplaces, setMarketplaces] = useState<MarketplaceInfo[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch("/api/clients").then((r) => r.json()),
      apiFetch("/api/marketplace/connectors/marketplaces").then((r) => (r.ok ? r.json() : {})),
    ])
      .then(([cData, mData]) => {
        const list: Client[] = Array.isArray(cData) ? cData : cData?.items ?? [];
        setClients(list);
        if (list[0]) setClientId(list[0].id);
        const m = mData as { marketplaces?: MarketplaceInfo[] };
        setMarketplaces(Array.isArray(m.marketplaces) ? m.marketplaces : []);
      })
      .catch(() => {
        setClients([]);
        setMarketplaces([]);
      })
      .finally(() => setLoading(false));
  }, [apiFetch]);

  useEffect(() => {
    if (!clientId) return;
    const q = new URLSearchParams({ clientId });
    apiFetch(`/api/marketplace/connectors?${q}`)
      .then((r) => (r.ok ? r.json() : {}))
      .then((d: { connections?: Connection[] }) => setConnections(Array.isArray(d.connections) ? d.connections : []))
      .catch(() => setConnections([]));
  }, [apiFetch, clientId]);

  if (loading) {
    return <div className="p-8 text-slate-500">Loading…</div>;
  }

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Marketplace connectors</h1>
          <p className="text-sm text-slate-500 mt-1">Supported channels and your registered connections.</p>
        </div>
        <Link href="/dashboard/marketplace" className="text-sm text-indigo-600 hover:underline">Products →</Link>
      </div>

      {clients.length > 0 && (
        <div className="flex flex-wrap gap-3 items-center">
          <label className="text-sm text-slate-600">Brand</label>
          <select
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            className="border border-slate-200 rounded-lg px-3 py-2 text-sm min-w-[200px]"
          >
            {clients.map((c) => (
              <option key={c.id} value={c.id}>{c.businessName}</option>
            ))}
          </select>
        </div>
      )}

      <section className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-sm font-semibold text-slate-800 mb-3">Supported marketplaces</h2>
        <ul className="grid sm:grid-cols-2 gap-2 text-sm">
          {marketplaces.map((m) => (
            <li key={m.id} className="border border-slate-100 rounded-lg px-3 py-2">
              <span className="font-medium text-slate-800">{m.name}</span>
              <span className="text-slate-400 text-xs ml-2">{m.status}</span>
              <p className="text-xs text-slate-500 mt-0.5">{m.regions.join(", ")}</p>
            </li>
          ))}
        </ul>
        {marketplaces.length === 0 && (
          <p className="text-sm text-slate-400">Could not load marketplace catalog.</p>
        )}
      </section>

      <section className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-sm font-semibold text-slate-800 mb-3">Your connections</h2>
        {connections.length === 0 ? (
          <p className="text-sm text-slate-400">No connections for this brand. Use the marketplace service API or future UI to register credentials.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {connections.map((c) => (
              <li key={c.id} className="flex justify-between border-b border-slate-100 pb-2">
                <span className="font-medium">{c.marketplace}</span>
                <span className="text-slate-500">{c.status}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
