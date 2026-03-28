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

interface ProductRow {
  id: string;
  name: string;
  sku: string | null;
  category: string;
  basePrice: number;
  currency: string;
  status?: string;
  listings?: { id: string; marketplace: string; status: string }[];
}

const LIMIT = 20;

export default function MarketplaceProductsPage() {
  const apiFetch = useDashboardFetch();
  const features = useFeatures();
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  const [items, setItems] = useState<ProductRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [cName, setCName] = useState("");
  const [cDesc, setCDesc] = useState("");
  const [cCat, setCCat] = useState("");
  const [cPrice, setCPrice] = useState("");
  const [cCurr, setCCurr] = useState("AED");
  const [creating, setCreating] = useState(false);
  const [listHint, setListHint] = useState<string | null>(null);
  const [listingsNote, setListingsNote] = useState<string | null>(null);

  useEffect(() => {
    if (!features.loaded || !features.marketplace) {
      setLoading(false);
      return;
    }
    apiFetch("/api/clients")
      .then((r) => r.json())
      .then((data: Client[] | { items?: Client[] }) => {
        const raw = Array.isArray(data) ? data : data?.items ?? [];
        const list = raw.filter((c) => isMarketplaceEligibleIndustry(c.industry));
        setClients(list);
        setClientId((prev) => {
          if (prev && list.some((c) => c.id === prev)) return prev;
          return list[0]?.id || "";
        });
      })
      .catch(() => setClients([]))
      .finally(() => setLoading(false));
  }, [apiFetch, features.loaded, features.marketplace]);

  const loadProducts = useCallback(async () => {
    if (!clientId) return;
    const q = new URLSearchParams({ clientId, limit: String(LIMIT), offset: String((page - 1) * LIMIT) });
    if (status) q.set("status", status);
    const res = await apiFetch(`/api/marketplace/products?${q}`);
    if (!res.ok) {
      setItems([]);
      setTotal(0);
      setListingsNote(null);
      const hint = hintForMarketplaceProxyFailure(res.status);
      setListHint(hint);
      toast.error(hint, { id: "marketplace-proxy", duration: 10_000 });
      return;
    }
    setListHint(null);
    const data = await res.json();
    setItems(Array.isArray(data.items) ? data.items : []);
    setTotal(typeof data.total === "number" ? data.total : 0);
    if (typeof data.note === "string" && data.note.trim()) setListingsNote(data.note.trim());
    else setListingsNote(null);
  }, [apiFetch, clientId, page, status]);

  useEffect(() => {
    if (!clientId) return;
    loadProducts();
  }, [clientId, loadProducts]);

  const createProduct = async () => {
    if (!cName.trim() || !cDesc.trim() || !cCat.trim() || cPrice === "") return;
    setCreating(true);
    try {
      const res = await apiFetch("/api/marketplace/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          name: cName.trim(),
          description: cDesc.trim(),
          category: cCat.trim(),
          basePrice: Number(cPrice),
          currency: cCurr.trim() || "AED",
        }),
      });
      if (res.ok) {
        toast.success("Product created");
        setShowCreate(false);
        setCName("");
        setCDesc("");
        setCCat("");
        setCPrice("");
        loadProducts();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(messageFromApi(res.status, typeof err.error === "string" ? err.error : null));
      }
    } finally {
      setCreating(false);
    }
  };

  const deleteProduct = async (id: string) => {
    if (!confirm("Delete this product?")) return;
    const res = await apiFetch(`/api/marketplace/products/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Deleted");
      loadProducts();
    } else {
      const err = await res.json().catch(() => ({}));
      toast.error(messageFromApi(res.status, typeof err.error === "string" ? err.error : null));
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  if (!features.loaded) {
    return <div className="p-8 text-slate-500">Loading…</div>;
  }

  if (!features.marketplace) {
    return (
      <div className="p-4 md:p-8 max-w-lg mx-auto">
        <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-semibold text-slate-900">Marketplace</h1>
          <p className="mt-2 text-sm text-slate-600">
            Product catalog and marketplace connectors are available on plans that include the marketplace feature.
          </p>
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
    <div className="p-4 md:p-8 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Marketplace products</h1>
          <p className="text-sm text-slate-500 mt-1">Catalog synced with the marketplace service.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="text-sm font-medium px-4 py-2 bg-indigo-600 text-white rounded-lg"
          >
            New product
          </button>
          <Link href="/dashboard/marketplace/connectors" className="text-sm font-medium text-indigo-600 hover:underline self-center">
            Connectors →
          </Link>
        </div>
      </div>

      {listHint && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50/95 px-4 py-3 text-sm text-rose-900 flex flex-wrap items-start justify-between gap-3"
        >
          <p className="min-w-0 flex-1 leading-relaxed">{listHint}</p>
          <button
            type="button"
            onClick={() => setListHint(null)}
            className="shrink-0 text-xs font-medium text-rose-800 underline decoration-rose-400 hover:text-rose-950"
          >
            Dismiss
          </button>
        </div>
      )}

      {listingsNote && (
        <div
          role="status"
          className="rounded-xl border border-sky-200 bg-sky-50/95 px-4 py-3 text-sm text-sky-950 flex flex-wrap items-start justify-between gap-3"
        >
          <p className="min-w-0 flex-1 leading-relaxed">
            <span className="font-semibold text-sky-900">Listings: </span>
            {listingsNote}
          </p>
          <button
            type="button"
            onClick={() => setListingsNote(null)}
            className="shrink-0 text-xs font-medium text-sky-800 underline decoration-sky-400 hover:text-sky-950"
          >
            Dismiss
          </button>
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40" onClick={() => setShowCreate(false)}
          onKeyDown={(e) => { if (e.key === 'Escape') setShowCreate(false); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="mp-create-title" className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-5 space-y-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 id="mp-create-title" className="font-semibold text-slate-900">Create product</h2>
            <div>
              <label htmlFor="mp-name" className="block text-sm font-medium text-slate-700 mb-1">Product name</label>
              <input id="mp-name" value={cName} onChange={(e) => setCName(e.target.value)} placeholder="e.g. Social Media Package" className="w-full border rounded-lg px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="mp-desc" className="block text-sm font-medium text-slate-700 mb-1">Description</label>
              <textarea id="mp-desc" value={cDesc} onChange={(e) => setCDesc(e.target.value)} placeholder="Describe what this product includes" rows={3} className="w-full border rounded-lg px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="mp-cat" className="block text-sm font-medium text-slate-700 mb-1">Category</label>
              <input id="mp-cat" value={cCat} onChange={(e) => setCCat(e.target.value)} placeholder="e.g. Marketing, Design" className="w-full border rounded-lg px-3 py-2 text-sm" />
            </div>
            <div className="flex gap-3">
              <div className="flex-1">
                <label htmlFor="mp-price" className="block text-sm font-medium text-slate-700 mb-1">Base price</label>
                <input id="mp-price" value={cPrice} onChange={(e) => setCPrice(e.target.value)} placeholder="0.00" type="number" className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
              <div className="w-24">
                <label htmlFor="mp-curr" className="block text-sm font-medium text-slate-700 mb-1">Currency</label>
                <input id="mp-curr" value={cCurr} onChange={(e) => setCCurr(e.target.value)} placeholder="AED" className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="flex gap-2 justify-end pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 text-sm font-medium border rounded-lg hover:bg-slate-50 transition-colors">
                Cancel
              </button>
              <button type="button" disabled={creating} onClick={createProduct} className="px-4 py-2 text-sm font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors">
                {creating ? 'Creating...' : 'Create product'}
              </button>
            </div>
          </div>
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
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="border border-slate-200 rounded-lg px-3 py-2 text-sm"
          >
            <option value="">All statuses</option>
            <option value="draft">draft</option>
            <option value="active">active</option>
            <option value="archived">archived</option>
          </select>
          <span className="text-xs text-slate-400">
            {total} product{total === 1 ? "" : "s"}
          </span>
        </div>
      ) : (
        <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-4 text-sm text-sky-900">
          <p className="font-medium">No product-based brands yet</p>
          <p className="mt-1 text-sky-800/90">
            Marketplace is for e-commerce, retail, F&amp;B, manufacturing, and beauty brands. Add a brand in one of these
            industries, or set the industry on an existing brand in brand settings.
          </p>
          <Link href="/dashboard/clients/new" className="mt-3 inline-block text-sm font-medium text-indigo-600 hover:underline">
            Add brand →
          </Link>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
        {items.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-sm">No products for this brand yet.</div>
        ) : (
          items.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 hover:bg-slate-50">
              <Link href={`/dashboard/marketplace/${p.id}`} className="min-w-0 flex-1">
                <p className="font-medium text-slate-900 truncate">{p.name}</p>
                <p className="text-xs text-slate-500">
                  {p.category}
                  {p.sku ? ` · ${p.sku}` : ""}
                  {p.status ? ` · ${p.status}` : ""}
                </p>
              </Link>
              <div className="flex items-center gap-3 shrink-0">
                <div className="text-right">
                  <p className="text-sm font-medium text-slate-800">
                    {p.basePrice} {p.currency}
                  </p>
                  {p.listings && p.listings.length > 0 && (
                    <p className="text-[10px] text-slate-400">{p.listings.length} listing(s)</p>
                  )}
                </div>
                <button type="button" onClick={() => deleteProduct(p.id)} className="text-xs text-red-600 hover:underline">
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex justify-center gap-2 text-sm">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="px-3 py-1 border rounded-lg disabled:opacity-50"
          >
            Prev
          </button>
          <span className="self-center text-slate-600">
            Page {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1 border rounded-lg disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
