"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { useFeatures } from "@/app/dashboard/FeaturesProvider";
import { toast } from "sonner";
import { messageFromApi } from "@/lib/errors";

interface MarketplaceCatalogItem {
  id: string;
  name: string;
  regions: string[];
}

interface Listing {
  id: string;
  marketplace: string;
  marketplaceRegion: string;
  status: string;
  optimizationScore?: number | null;
  commerceUrl?: string | null;
  title: string;
  description: string;
  bulletPoints: string[];
  searchTerms: string[];
  price: number;
  currency: string;
  salePrice?: number | null;
  language?: string;
}

interface Product {
  id: string;
  name: string;
  description: string;
  category: string;
  basePrice: number;
  currency: string;
  sku: string | null;
  status: string;
  images?: string[];
  listings: Listing[];
}

export default function MarketplaceProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const productId = params.productId as string;
  const apiFetch = useDashboardFetch();
  const features = useFeatures();
  const [catalog, setCatalog] = useState<MarketplaceCatalogItem[]>([]);
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingProduct, setSavingProduct] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [genMarketplace, setGenMarketplace] = useState<string>("shopify");
  const [genRegion, setGenRegion] = useState<string>("UAE");
  const [generating, setGenerating] = useState(false);
  const [newImageUrl, setNewImageUrl] = useState("");
  const [addingImage, setAddingImage] = useState(false);
  const [enhanceSourceUrl, setEnhanceSourceUrl] = useState("");
  const [enhancing, setEnhancing] = useState(false);

  useEffect(() => {
    if (!features.loaded || !features.marketplace) return;
    apiFetch("/api/marketplace/connectors/marketplaces")
      .then((r) => (r.ok ? r.json() : {}))
      .then((d: { marketplaces?: MarketplaceCatalogItem[] }) => {
        const m = Array.isArray(d.marketplaces) ? d.marketplaces : [];
        setCatalog(m);
        if (m.length > 0) {
          setGenMarketplace((prev) => (m.some((x) => x.id === prev) ? prev : m[0].id));
        }
      })
      .catch(() => setCatalog([]));
  }, [apiFetch, features.loaded, features.marketplace]);

  const selectedCatalogMp = catalog.find((m) => m.id === genMarketplace);
  useEffect(() => {
    const r = selectedCatalogMp?.regions?.[0];
    if (r) setGenRegion(r);
  }, [genMarketplace, selectedCatalogMp]);

  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editCat, setEditCat] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editCurr, setEditCurr] = useState("");
  const [editSku, setEditSku] = useState("");
  const [editStatus, setEditStatus] = useState("draft");

  const load = useCallback(async () => {
    const r = await apiFetch(`/api/marketplace/products/${encodeURIComponent(productId)}`);
    if (!r.ok) return null;
    return r.json() as Promise<Product>;
  }, [apiFetch, productId]);

  useEffect(() => {
    if (!productId) return;
    setLoading(true);
    load()
      .then((p) => {
        setProduct(p);
        if (p) {
          setEditName(p.name);
          setEditDesc(p.description);
          setEditCat(p.category);
          setEditPrice(String(p.basePrice));
          setEditCurr(p.currency);
          setEditSku(p.sku ?? "");
          setEditStatus(p.status || "draft");
          const imgs = Array.isArray(p.images) ? p.images : [];
          setEnhanceSourceUrl((prev) => (prev && imgs.includes(prev) ? prev : imgs[0] ?? ""));
        }
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [productId, load]);

  const refresh = async () => {
    const p = await load();
    if (p) {
      setProduct(p);
      setEditName(p.name);
      setEditDesc(p.description);
      setEditCat(p.category);
      setEditPrice(String(p.basePrice));
      setEditCurr(p.currency);
      setEditSku(p.sku ?? "");
      setEditStatus(p.status || "draft");
    }
  };

  const saveProduct = async () => {
    if (!product) return;
    setSavingProduct(true);
    try {
      const res = await apiFetch(`/api/marketplace/products/${encodeURIComponent(product.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          description: editDesc.trim(),
          category: editCat.trim(),
          basePrice: Number(editPrice),
          currency: editCurr.trim() || "AED",
          sku: editSku.trim() || null,
          status: editStatus,
        }),
      });
      if (res.ok) {
        toast.success("Product saved");
        await refresh();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(messageFromApi(res.status, typeof err.error === "string" ? err.error : null));
      }
    } finally {
      setSavingProduct(false);
    }
  };

  const deleteProduct = async () => {
    if (!product || !confirm("Delete this product and all listings?")) return;
    const res = await apiFetch(`/api/marketplace/products/${encodeURIComponent(product.id)}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Product deleted");
      router.push("/dashboard/marketplace");
    } else {
      const err = await res.json().catch(() => ({}));
      toast.error(messageFromApi(res.status, typeof err.error === "string" ? err.error : null));
    }
  };

  const addImageUrl = async () => {
    if (!product) return;
    const url = newImageUrl.trim();
    if (!url) {
      toast.error("Enter an image URL");
      return;
    }
    const existing = Array.isArray(product.images) ? product.images : [];
    if (existing.includes(url)) {
      toast.error("That URL is already on this product");
      return;
    }
    if (existing.length >= 20) {
      toast.error("Maximum 20 images per product");
      return;
    }
    setAddingImage(true);
    try {
      const res = await apiFetch(`/api/marketplace/products/${encodeURIComponent(product.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ images: [...existing, url] }),
      });
      if (res.ok) {
        toast.success("Image added");
        setNewImageUrl("");
        setEnhanceSourceUrl(url);
        await refresh();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(messageFromApi(res.status, typeof err.error === "string" ? err.error : null));
      }
    } finally {
      setAddingImage(false);
    }
  };

  const enhanceProductPhoto = async () => {
    if (!product) return;
    const src = enhanceSourceUrl.trim();
    if (!src) {
      toast.error("Add a product image URL first, then pick it as the source");
      return;
    }
    setEnhancing(true);
    try {
      const res = await apiFetch(
        `/api/marketplace/products/${encodeURIComponent(product.id)}/enhance-photo`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sourceImageUrl: src }),
        }
      );
      if (res.ok) {
        toast.success("Enhanced photo added (remove.bg + white background)");
        await refresh();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(messageFromApi(res.status, typeof err.error === "string" ? err.error : null));
      }
    } finally {
      setEnhancing(false);
    }
  };

  const generateListing = async () => {
    setGenerating(true);
    try {
      const res = await apiFetch("/api/marketplace/listings/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          marketplace: genMarketplace,
          marketplaceRegion: genRegion,
          language: "en",
        }),
      });
      if (res.ok) {
        const data = await res.json();
        toast.success("Listing generated");
        if (data?.id) setExpandedId(data.id);
        await refresh();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(messageFromApi(res.status, typeof err.error === "string" ? err.error : null));
      }
    } finally {
      setGenerating(false);
    }
  };

  const saveListing = async (listing: Listing, draft: Partial<Listing>) => {
    const res = await apiFetch(`/api/marketplace/listings/${encodeURIComponent(listing.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draft),
    });
    if (res.ok) {
      toast.success("Listing updated");
      await refresh();
    } else {
      const err = await res.json().catch(() => ({}));
      toast.error(messageFromApi(res.status, typeof err.error === "string" ? err.error : null));
    }
  };

  if (!features.loaded) {
    return <div className="p-8 text-slate-500">Loading…</div>;
  }

  if (!features.marketplace) {
    return (
      <div className="p-4 md:p-8 max-w-lg mx-auto">
        <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-semibold text-slate-900">Marketplace</h1>
          <p className="mt-2 text-sm text-slate-600">This page is available when marketplace is enabled on your plan.</p>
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

  if (!product) {
    return (
      <div className="p-8 max-w-3xl mx-auto">
        <Link href="/dashboard/marketplace" className="text-indigo-600 text-sm hover:underline">
          ← Products
        </Link>
        <p className="mt-4 text-slate-600">Product not found.</p>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/dashboard/marketplace" className="text-sm text-indigo-600 hover:underline">
          ← All products
        </Link>
        <button type="button" onClick={deleteProduct} className="text-sm text-red-600 hover:underline">
          Delete product
        </button>
      </div>

      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{product.name}</h1>
        <p className="text-sm text-slate-500 mt-1">
          {product.category} · {product.basePrice} {product.currency} · {product.status}
        </p>
      </div>

      <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-800">Edit product</h2>
        <input
          value={editName}
          onChange={(e) => setEditName(e.target.value)}
          className="w-full border rounded-lg px-3 py-2 text-sm"
          placeholder="Name"
        />
        <textarea
          value={editDesc}
          onChange={(e) => setEditDesc(e.target.value)}
          rows={4}
          className="w-full border rounded-lg px-3 py-2 text-sm"
          placeholder="Description"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input value={editCat} onChange={(e) => setEditCat(e.target.value)} className="border rounded-lg px-3 py-2 text-sm" placeholder="Category" />
          <input value={editSku} onChange={(e) => setEditSku(e.target.value)} className="border rounded-lg px-3 py-2 text-sm" placeholder="SKU" />
          <input value={editPrice} onChange={(e) => setEditPrice(e.target.value)} type="number" className="border rounded-lg px-3 py-2 text-sm" placeholder="Base price" />
          <input value={editCurr} onChange={(e) => setEditCurr(e.target.value)} className="border rounded-lg px-3 py-2 text-sm" placeholder="Currency" />
          <select value={editStatus} onChange={(e) => setEditStatus(e.target.value)} className="border rounded-lg px-3 py-2 text-sm sm:col-span-2">
            <option value="draft">draft</option>
            <option value="active">active</option>
            <option value="archived">archived</option>
          </select>
        </div>
        <button
          type="button"
          disabled={savingProduct}
          onClick={saveProduct}
          className="text-sm font-medium px-4 py-2 bg-indigo-600 text-white rounded-lg disabled:opacity-50"
        >
          Save product
        </button>
      </section>

      <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-800">Product images</h2>
        <p className="text-xs text-slate-500">
          Paste a public image URL (for example from your creative library upload), then optionally run AI enhancement to remove the background and normalize size for listings.
        </p>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={newImageUrl}
            onChange={(e) => setNewImageUrl(e.target.value)}
            className="flex-1 border rounded-lg px-3 py-2 text-sm"
            placeholder="https://…"
          />
          <button
            type="button"
            disabled={addingImage}
            onClick={addImageUrl}
            className="text-sm font-medium px-4 py-2 bg-slate-800 text-white rounded-lg disabled:opacity-50 shrink-0"
          >
            {addingImage ? "Adding…" : "Add URL"}
          </button>
        </div>
        {Array.isArray(product.images) && product.images.length > 0 ? (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-3">
              {product.images.map((u) => (
                <a
                  key={u}
                  href={u}
                  target="_blank"
                  rel="noreferrer"
                  className="block w-24 h-24 rounded-lg border border-slate-200 overflow-hidden bg-slate-50 shrink-0"
                >
                  <img src={u} alt="" className="w-full h-full object-contain" />
                </a>
              ))}
            </div>
            <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
              <label className="text-xs text-slate-600 shrink-0">Enhance source</label>
              <select
                value={enhanceSourceUrl}
                onChange={(e) => setEnhanceSourceUrl(e.target.value)}
                className="flex-1 border rounded-lg px-3 py-2 text-sm min-w-0"
              >
                {product.images.map((u) => (
                  <option key={u} value={u}>
                    {u.length > 72 ? `${u.slice(0, 72)}…` : u}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={enhancing || !enhanceSourceUrl}
                onClick={enhanceProductPhoto}
                className="text-sm font-medium px-4 py-2 bg-emerald-600 text-white rounded-lg disabled:opacity-50 shrink-0"
              >
                {enhancing ? "Enhancing…" : "Enhance for marketplace"}
              </button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-400">No images yet. Add at least one URL to enable enhancement.</p>
        )}
      </section>

      <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-800">Marketplace listings</h2>
          <div className="flex flex-wrap gap-2 items-center">
            <select value={genMarketplace} onChange={(e) => setGenMarketplace(e.target.value)} className="border rounded-lg px-2 py-1.5 text-xs">
              {(catalog.length > 0 ? catalog : [{ id: "shopify", name: "Shopify", regions: ["UAE", "KSA", "INDIA"] }]).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <select value={genRegion} onChange={(e) => setGenRegion(e.target.value)} className="border rounded-lg px-2 py-1.5 text-xs">
              {(selectedCatalogMp?.regions?.length ? selectedCatalogMp.regions : ["UAE", "KSA", "INDIA"]).map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={generating}
              onClick={generateListing}
              className="text-xs font-medium px-3 py-1.5 bg-violet-600 text-white rounded-lg disabled:opacity-50"
            >
              {generating ? "Generating…" : "Generate with AI"}
            </button>
          </div>
        </div>

        {product.listings.length === 0 ? (
          <p className="text-sm text-slate-400">No listings yet. Use “Generate with AI” or sync from a connector.</p>
        ) : (
          <ul className="space-y-3">
            {product.listings.map((l) => (
              <ListingCard
                key={l.id}
                listing={l}
                expanded={expandedId === l.id}
                onToggle={() => setExpandedId((id) => (id === l.id ? null : l.id))}
                onSave={(draft) => saveListing(l, draft)}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function ListingCard({
  listing,
  expanded,
  onToggle,
  onSave,
}: {
  listing: Listing;
  expanded: boolean;
  onToggle: () => void;
  onSave: (draft: Partial<Listing>) => void;
}) {
  const [title, setTitle] = useState(listing.title);
  const [description, setDescription] = useState(listing.description);
  const [bullets, setBullets] = useState(listing.bulletPoints.join("\n"));
  const [price, setPrice] = useState(String(listing.price));
  const [status, setStatus] = useState(listing.status);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setTitle(listing.title);
    setDescription(listing.description);
    setBullets(listing.bulletPoints.join("\n"));
    setPrice(String(listing.price));
    setStatus(listing.status);
  }, [listing]);

  const submit = async () => {
    setSaving(true);
    try {
      await onSave({
        title,
        description,
        bulletPoints: bullets
          .split("\n")
          .map((b) => b.trim())
          .filter(Boolean),
        price: Number(price),
        status,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <li className="border border-slate-100 rounded-lg overflow-hidden">
      <button type="button" onClick={onToggle} className="w-full flex justify-between items-center gap-3 px-3 py-2.5 text-left bg-slate-50 hover:bg-slate-100">
        <span className="font-medium text-slate-800 text-sm">
          {listing.marketplace} · {listing.marketplaceRegion}
        </span>
        <span className="text-xs text-slate-500 shrink-0">
          {listing.status}
          {listing.optimizationScore != null ? ` · score ${listing.optimizationScore}` : ""}
        </span>
      </button>
      {expanded && (
        <div className="p-4 space-y-3 text-sm border-t border-slate-100">
          {listing.commerceUrl && (
            <a href={listing.commerceUrl} target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline text-xs break-all">
              {listing.commerceUrl}
            </a>
          )}
          <div>
            <label className="text-xs text-slate-500 block mb-1">Title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          </div>
          <div>
            <label className="text-xs text-slate-500 block mb-1">Description</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={5} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          </div>
          <div>
            <label className="text-xs text-slate-500 block mb-1">Bullet points (one per line)</label>
            <textarea value={bullets} onChange={(e) => setBullets(e.target.value)} rows={4} className="w-full border rounded-lg px-2 py-1.5 text-sm font-mono text-xs" />
          </div>
          <div className="flex flex-wrap gap-2 items-end">
            <div>
              <label className="text-xs text-slate-500 block mb-1">Listing price</label>
              <input value={price} onChange={(e) => setPrice(e.target.value)} type="number" className="border rounded-lg px-2 py-1.5 text-sm w-32" />
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-1">Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value)} className="border rounded-lg px-2 py-1.5 text-sm">
                <option value="draft">draft</option>
                <option value="pending_review">pending_review</option>
                <option value="live">live</option>
                <option value="paused">paused</option>
              </select>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={submit}
              className="text-xs font-medium px-3 py-1.5 bg-slate-900 text-white rounded-lg disabled:opacity-50"
            >
              Save listing
            </button>
          </div>
          {listing.searchTerms?.length > 0 && (
            <p className="text-xs text-slate-500">
              <span className="font-medium">Search terms:</span> {listing.searchTerms.join(", ")}
            </p>
          )}
        </div>
      )}
    </li>
  );
}
