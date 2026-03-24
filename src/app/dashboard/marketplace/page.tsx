"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";

interface Client {
  id: string;
  businessName: string;
}

interface ProductRow {
  id: string;
  name: string;
  sku: string | null;
  category: string;
  basePrice: number;
  currency: string;
  listings?: { id: string; marketplace: string; status: string }[];
}

export default function MarketplaceProductsPage() {
  const apiFetch = useDashboardFetch();
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  const [items, setItems] = useState<ProductRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch("/api/clients")
      .then((r) => r.json())
      .then((data: Client[] | { items?: Client[] }) => {
        const list = Array.isArray(data) ? data : data?.items ?? [];
        setClients(list);
        setClientId((prev) => prev || list[0]?.id || "");
      })
      .catch(() => setClients([]))
      .finally(() => setLoading(false));
  }, [apiFetch]);

  const loadProducts = useCallback(async () => {
    if (!clientId) return;
    const q = new URLSearchParams({ clientId });
    const res = await apiFetch(`/api/marketplace/products?${q}`);
    if (!res.ok) {
      setItems([]);
      setTotal(0);
      return;
    }
    const data = await res.json();
    setItems(Array.isArray(data.items) ? data.items : []);
    setTotal(typeof data.total === "number" ? data.total : 0);
  }, [apiFetch, clientId]);

  useEffect(() => {
    if (!clientId) return;
    loadProducts();
  }, [clientId, loadProducts]);

  if (loading) {
    return <div className="p-8 text-slate-500">Loading…</div>;
  }

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Marketplace products</h1>
          <p className="text-sm text-slate-500 mt-1">Catalog synced with the marketplace service.</p>
        </div>
        <Link
          href="/dashboard/marketplace/connectors"
          className="text-sm font-medium text-indigo-600 hover:underline"
        >
          Connector setup →
        </Link>
      </div>

      {clients.length > 0 ? (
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
          <span className="text-xs text-slate-400">{total} product{total === 1 ? "" : "s"}</span>
        </div>
      ) : (
        <p className="text-sm text-amber-700">Add a brand first to manage marketplace products.</p>
      )}

      <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
        {items.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-sm">No products for this brand yet.</div>
        ) : (
          items.map((p) => (
            <Link
              key={p.id}
              href={`/dashboard/marketplace/${p.id}`}
              className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-slate-50 transition"
            >
              <div className="min-w-0">
                <p className="font-medium text-slate-900 truncate">{p.name}</p>
                <p className="text-xs text-slate-500">{p.category}{p.sku ? ` · ${p.sku}` : ""}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-sm font-medium text-slate-800">
                  {p.basePrice} {p.currency}
                </p>
                {p.listings && p.listings.length > 0 && (
                  <p className="text-[10px] text-slate-400">{p.listings.length} listing(s)</p>
                )}
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
