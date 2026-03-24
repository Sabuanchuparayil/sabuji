"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";

interface Listing {
  id: string;
  marketplace: string;
  status: string;
  optimizationScore?: number | null;
  externalUrl?: string | null;
}

interface Product {
  id: string;
  name: string;
  description: string;
  category: string;
  basePrice: number;
  currency: string;
  sku: string | null;
  listings: Listing[];
}

export default function MarketplaceProductDetailPage() {
  const params = useParams();
  const productId = params.productId as string;
  const apiFetch = useDashboardFetch();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!productId) return;
    setLoading(true);
    apiFetch(`/api/marketplace/products/${encodeURIComponent(productId)}`)
      .then(async (r) => {
        if (!r.ok) return null;
        return r.json();
      })
      .then(setProduct)
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [apiFetch, productId]);

  if (loading) {
    return <div className="p-8 text-slate-500">Loading…</div>;
  }

  if (!product) {
    return (
      <div className="p-8 max-w-3xl mx-auto">
        <Link href="/dashboard/marketplace" className="text-indigo-600 text-sm hover:underline">← Products</Link>
        <p className="mt-4 text-slate-600">Product not found.</p>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-6">
      <Link href="/dashboard/marketplace" className="text-sm text-indigo-600 hover:underline">← All products</Link>

      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{product.name}</h1>
        <p className="text-sm text-slate-500 mt-1">{product.category} · {product.basePrice} {product.currency}</p>
      </div>

      <section className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-sm font-semibold text-slate-800 mb-2">Description</h2>
        <p className="text-sm text-slate-600 whitespace-pre-wrap">{product.description}</p>
      </section>

      <section className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-sm font-semibold text-slate-800 mb-3">Listings</h2>
        {product.listings.length === 0 ? (
          <p className="text-sm text-slate-400">No marketplace listings yet.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {product.listings.map((l) => (
              <li key={l.id} className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <span className="font-medium text-slate-800">{l.marketplace}</span>
                <span className="text-slate-500">{l.status}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
