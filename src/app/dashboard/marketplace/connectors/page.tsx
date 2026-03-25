"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { useFeatures } from "@/app/dashboard/FeaturesProvider";
import { toast } from "sonner";
import { messageFromApi } from "@/lib/errors";
import { isMarketplaceEligibleIndustry } from "@/lib/marketplace-eligibility";
import { hintForMarketplaceProxyFailure } from "@/lib/service-proxy-hints";

interface Client {
  id: string;
  businessName: string;
  industry?: string;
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
  region: string;
  storeName: string | null;
  storeUrl: string | null;
  status: string;
  lastSyncedAt: string | null;
  lastHealthCheck: string | null;
  createdAt: string;
}

export default function MarketplaceConnectorsPage() {
  const apiFetch = useDashboardFetch();
  const features = useFeatures();
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  const [marketplaces, setMarketplaces] = useState<MarketplaceInfo[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [loading, setLoading] = useState(true);
  const [mp, setMp] = useState("");
  const [region, setRegion] = useState("");
  const [storeName, setStoreName] = useState("");
  const [storeUrl, setStoreUrl] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [catalogHint, setCatalogHint] = useState<string | null>(null);

  useEffect(() => {
    if (!features.loaded || !features.marketplace) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const [cRes, mRes] = await Promise.all([
          apiFetch("/api/clients"),
          apiFetch("/api/marketplace/connectors/marketplaces"),
        ]);
        if (cancelled) return;
        const cData = cRes.ok ? await cRes.json() : {};
        const raw: Client[] = Array.isArray(cData) ? cData : (cData as { items?: Client[] })?.items ?? [];
        const list = raw.filter((c) => isMarketplaceEligibleIndustry(c.industry));
        setClients(list);
        setClientId((prev) => {
          if (prev && list.some((c) => c.id === prev)) return prev;
          return list[0]?.id ?? "";
        });
        if (!mRes.ok) {
          const hint = hintForMarketplaceProxyFailure(mRes.status);
          setCatalogHint(hint);
          toast.error(hint, { id: "marketplace-catalog-proxy", duration: 10_000 });
          setMarketplaces([]);
        } else {
          setCatalogHint(null);
          const mData = (await mRes.json()) as { marketplaces?: MarketplaceInfo[] };
          setMarketplaces(Array.isArray(mData.marketplaces) ? mData.marketplaces : []);
        }
      } catch {
        if (!cancelled) {
          setClients([]);
          setMarketplaces([]);
          setCatalogHint(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [apiFetch, features.loaded, features.marketplace]);

  const loadConnections = useCallback(async () => {
    if (!clientId) return;
    const q = new URLSearchParams({ clientId });
    const r = await apiFetch(`/api/marketplace/connectors?${q}`);
    if (!r.ok) {
      setConnections([]);
      const hint = hintForMarketplaceProxyFailure(r.status);
      toast.error(hint, { id: "marketplace-connectors-list", duration: 10_000 });
      return;
    }
    const d = await r.json();
    setConnections(Array.isArray(d.connections) ? d.connections : []);
  }, [apiFetch, clientId]);

  useEffect(() => {
    loadConnections();
  }, [loadConnections]);

  const selectedMp = marketplaces.find((m) => m.id === mp);
  useEffect(() => {
    if (selectedMp?.regions?.[0]) setRegion(selectedMp.regions[0]);
  }, [mp, selectedMp]);

  const register = async () => {
    if (!clientId || !mp) return;
    const res = await apiFetch("/api/marketplace/connectors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId,
        marketplace: mp,
        region: region || undefined,
        storeName: storeName.trim() || undefined,
        storeUrl: storeUrl.trim() || undefined,
      }),
    });
    if (res.ok) {
      toast.success("Connection saved");
      setStoreName("");
      setStoreUrl("");
      loadConnections();
    } else {
      const err = await res.json().catch(() => ({}));
      toast.error(messageFromApi(res.status, typeof err.error === "string" ? err.error : null));
    }
  };

  const testConn = async (id: string) => {
    setBusyId(id);
    try {
      const res = await apiFetch(`/api/marketplace/connectors/${encodeURIComponent(id)}/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) toast.success(data.status === "connected" ? "Connection OK" : "Test finished");
      else toast.error(messageFromApi(res.status, typeof data.error === "string" ? data.error : null));
      loadConnections();
    } finally {
      setBusyId(null);
    }
  };

  const syncConn = async (id: string) => {
    setBusyId(id);
    try {
      const res = await apiFetch(`/api/marketplace/connectors/${encodeURIComponent(id)}/sync`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (res.ok) toast.success("Sync started / completed");
      else toast.error(messageFromApi(res.status, typeof data.error === "string" ? data.error : null));
      loadConnections();
    } finally {
      setBusyId(null);
    }
  };

  const delConn = async (id: string) => {
    if (!confirm("Remove this connection?")) return;
    const res = await apiFetch(`/api/marketplace/connectors/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Removed");
      loadConnections();
    }
  };

  if (!features.loaded) {
    return <div className="p-8 text-slate-500">Loading…</div>;
  }

  if (!features.marketplace) {
    return (
      <div className="p-4 md:p-8 max-w-lg mx-auto">
        <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-semibold text-slate-900">Marketplace connectors</h1>
          <p className="mt-2 text-sm text-slate-600">Connectors are available when marketplace is enabled on your plan.</p>
          <Link
            href="/dashboard/usage"
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
          >
            View credits &amp; plans
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return <div className="p-8 text-slate-500">Loading…</div>;
  }

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Marketplace connectors</h1>
          <p className="text-sm text-slate-500 mt-1">Register, test, and sync marketplace connections per brand.</p>
        </div>
        <Link href="/dashboard/marketplace" className="text-sm text-indigo-600 hover:underline">
          Products →
        </Link>
      </div>

      {catalogHint && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50/95 px-4 py-3 text-sm text-rose-900 flex flex-wrap items-start justify-between gap-3"
        >
          <p className="min-w-0 flex-1 leading-relaxed">{catalogHint}</p>
          <button
            type="button"
            onClick={() => setCatalogHint(null)}
            className="shrink-0 text-xs font-medium text-rose-800 underline decoration-rose-400 hover:text-rose-950"
          >
            Dismiss
          </button>
        </div>
      )}

      {clients.length > 0 ? (
        <div className="flex flex-wrap gap-3 items-center">
          <label className="text-sm text-slate-600">Brand</label>
          <select
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            className="border border-slate-200 rounded-lg px-3 py-2 text-sm min-w-[200px]"
          >
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.businessName}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-4 text-sm text-sky-900">
          <p className="font-medium">No product-based brands</p>
          <p className="mt-1 text-sky-800/90">
            Add an e-commerce, retail, F&amp;B, manufacturing, or beauty brand to use marketplace connectors.
          </p>
          <Link href="/dashboard/clients/new" className="mt-3 inline-block text-sm font-medium text-indigo-600 hover:underline">
            Add brand →
          </Link>
        </div>
      )}

      <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-800">Connect marketplace</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          <select value={mp} onChange={(e) => setMp(e.target.value)} className="border border-slate-300 rounded-lg px-3 py-2 text-sm">
            <option value="">Select marketplace…</option>
            {marketplaces.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <select value={region} onChange={(e) => setRegion(e.target.value)} className="border border-slate-300 rounded-lg px-3 py-2 text-sm">
            {(selectedMp?.regions ?? []).map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <input
            value={storeName}
            onChange={(e) => setStoreName(e.target.value)}
            placeholder="Store name (optional)"
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
          <input
            value={storeUrl}
            onChange={(e) => setStoreUrl(e.target.value)}
            placeholder="Store URL (optional)"
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <button
          type="button"
          disabled={!mp || !clientId}
          onClick={register}
          className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg disabled:opacity-50"
        >
          Save connection
        </button>
      </section>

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
        {marketplaces.length === 0 && <p className="text-sm text-slate-400">Could not load marketplace catalog.</p>}
      </section>

      <section className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-sm font-semibold text-slate-800 mb-3">Your connections</h2>
        {connections.length === 0 ? (
          <p className="text-sm text-slate-400">No connections for this brand yet.</p>
        ) : (
          <ul className="space-y-3 text-sm">
            {connections.map((c) => (
              <li key={c.id} className="border border-slate-100 rounded-lg p-3 flex flex-wrap justify-between gap-2">
                <div>
                  <p className="font-medium text-slate-900">
                    {c.marketplace} <span className="text-slate-500 font-normal">({c.region})</span>
                  </p>
                  <p className="text-xs text-slate-500">Status: {c.status}</p>
                  {c.storeName && <p className="text-xs text-slate-600">{c.storeName}</p>}
                  <p className="text-[10px] text-slate-400">
                    Last sync: {c.lastSyncedAt ? new Date(c.lastSyncedAt).toLocaleString() : "—"} · Health:{" "}
                    {c.lastHealthCheck ? new Date(c.lastHealthCheck).toLocaleString() : "—"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 items-center">
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => testConn(c.id)}
                    className="text-xs px-2 py-1 border rounded-lg"
                  >
                    Test
                  </button>
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => syncConn(c.id)}
                    className="text-xs px-2 py-1 border rounded-lg"
                  >
                    Sync
                  </button>
                  <button type="button" onClick={() => delConn(c.id)} className="text-xs text-red-600 hover:underline">
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
