"use client";

import { useEffect, useState, useCallback } from "react";
import { useAdminToken } from "../AdminTokenProvider";
import { notify } from "@/lib/notify";

interface Coupon {
  id: string;
  code: string;
  description: string | null;
  discountType: string;
  discountValue: number;
  applicablePlans: string | null;
  applicableTo: string;
  billingCycle: string;
  maxRedemptions: number | null;
  redemptionCount: number;
  maxPerAgency: number | null;
  expiresAt: string | null;
  isActive: boolean;
  createdAt: string;
}

const DISCOUNT_TYPES = [
  { value: "percent", label: "Percentage off" },
  { value: "fixed_amount", label: "Fixed amount (cents)" },
  { value: "credits", label: "Bonus AI credits" },
] as const;

const APPLICABLE_TO = [
  { value: "all", label: "All (subscription, credits, add-ons)" },
  { value: "subscription", label: "Subscription only" },
  { value: "credit_pack", label: "Credit packs only" },
  { value: "addon", label: "Add-ons only" },
] as const;

const BILLING_CYCLES = [
  { value: "all", label: "Both (monthly & annual)" },
  { value: "monthly", label: "Monthly only" },
  { value: "annual", label: "Annual only" },
] as const;

export default function AdminCouponsPage() {
  const token = useAdminToken();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showForm, setShowForm] = useState(false);

  const apiFetch = useCallback(
    (url: string, opts?: RequestInit) =>
      fetch(url, {
        ...opts,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          ...opts?.headers,
        },
        credentials: "include",
      }),
    [token]
  );

  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState("percent");
  const [discountValue, setDiscountValue] = useState("");
  const [applicableTo, setApplicableTo] = useState("all");
  const [billingCycle, setBillingCycle] = useState("all");
  const [applicablePlans, setApplicablePlans] = useState("");
  const [maxRedemptions, setMaxRedemptions] = useState("");
  const [maxPerAgency, setMaxPerAgency] = useState("1");
  const [expiresAt, setExpiresAt] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/api/coupons");
      if (res.ok) {
        const data = await res.json();
        setCoupons(Array.isArray(data) ? data : []);
      }
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async () => {
    if (!code.trim() || !discountValue.trim()) return;
    setCreating(true);
    try {
      const res = await apiFetch("/api/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim(),
          description: description.trim() || null,
          discountType,
          discountValue: Number(discountValue),
          applicableTo,
          billingCycle,
          applicablePlans: applicablePlans.trim() || null,
          maxRedemptions: maxRedemptions.trim() ? Number(maxRedemptions) : null,
          maxPerAgency: maxPerAgency.trim() ? Number(maxPerAgency) : null,
          expiresAt: expiresAt || null,
        }),
      });
      if (res.ok) {
        setShowForm(false);
        setCode("");
        setDescription("");
        setDiscountValue("");
        setApplicableTo("all");
        setBillingCycle("all");
        setApplicablePlans("");
        setMaxRedemptions("");
        setMaxPerAgency("1");
        setExpiresAt("");
        await load();
      } else {
        const err = await res.json().catch(() => ({}));
        notify.error((err as Record<string, string>).error || "Failed to create coupon");
      }
    } finally {
      setCreating(false);
    }
  };

  const toggleActive = async (coupon: Coupon) => {
    await apiFetch(`/api/coupons/${coupon.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !coupon.isActive }),
    });
    await load();
  };

  const discountLabel = (c: Coupon) => {
    if (c.discountType === "percent") return `${c.discountValue}% off`;
    if (c.discountType === "credits") return `${c.discountValue} bonus credits`;
    return `$${(c.discountValue / 100).toFixed(2)} off`;
  };

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Discount Coupons</h1>
          <p className="text-sm text-slate-500 mt-1">Create and manage promotional coupons for subscriptions, credits, and add-ons</p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm(!showForm)}
          className="px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 transition-colors"
        >
          {showForm ? "Cancel" : "Create Coupon"}
        </button>
      </div>

      {showForm && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 mb-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Code</label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="e.g. WELCOME20"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Description</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Welcome offer — 20% off first month"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Discount Type</label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {DISCOUNT_TYPES.map((dt) => (
                  <option key={dt.value} value={dt.value}>{dt.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                {discountType === "percent" ? "Percentage (0–100)" : discountType === "credits" ? "Credits" : "Amount (cents)"}
              </label>
              <input
                type="number"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                min={0}
                placeholder={discountType === "percent" ? "20" : discountType === "credits" ? "50" : "500"}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Applies to</label>
              <select
                value={applicableTo}
                onChange={(e) => setApplicableTo(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {APPLICABLE_TO.map((at) => (
                  <option key={at.value} value={at.value}>{at.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Billing Cycle</label>
              <select
                value={billingCycle}
                onChange={(e) => setBillingCycle(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {BILLING_CYCLES.map((bc) => (
                  <option key={bc.value} value={bc.value}>{bc.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Plan restriction <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                type="text"
                value={applicablePlans}
                onChange={(e) => setApplicablePlans(e.target.value)}
                placeholder="pro,scale"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Max total uses</label>
              <input
                type="number"
                value={maxRedemptions}
                onChange={(e) => setMaxRedemptions(e.target.value)}
                placeholder="Unlimited"
                min={0}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Max per agency</label>
              <input
                type="number"
                value={maxPerAgency}
                onChange={(e) => setMaxPerAgency(e.target.value)}
                placeholder="1"
                min={0}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Expires at <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="flex items-end">
              <button
                type="button"
                onClick={handleCreate}
                disabled={creating || !code.trim() || !discountValue.trim()}
                className="w-full px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition-colors"
              >
                {creating ? "Creating..." : "Create Coupon"}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="text-left px-4 py-3 font-semibold text-slate-700">Code</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-700">Discount</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-700">Applies to</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-700">Cycle</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-700">Used</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-700">Expires</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-700">Status</th>
                <th className="text-right px-4 py-3 font-semibold text-slate-700">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">Loading coupons...</td>
                </tr>
              ) : coupons.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">No coupons yet. Create one above.</td>
                </tr>
              ) : (
                coupons.map((c) => (
                  <tr key={c.id} className={c.isActive ? "" : "opacity-50"}>
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">{c.code}</td>
                    <td className="px-4 py-3 text-slate-700">{discountLabel(c)}</td>
                    <td className="px-4 py-3 text-slate-600 capitalize">{c.applicableTo.replace("_", " ")}</td>
                    <td className="px-4 py-3 text-slate-600 capitalize">{c.billingCycle === "all" ? "Both" : c.billingCycle}</td>
                    <td className="px-4 py-3 text-center text-slate-600">
                      {c.redemptionCount}{c.maxRedemptions != null ? `/${c.maxRedemptions}` : ""}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {c.expiresAt ? new Date(c.expiresAt).toLocaleDateString() : "Never"}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${c.isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                        {c.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleActive(c)}
                        className={`text-xs font-medium px-3 py-1.5 rounded-lg transition-colors ${
                          c.isActive
                            ? "bg-red-50 text-red-600 hover:bg-red-100"
                            : "bg-emerald-50 text-emerald-600 hover:bg-emerald-100"
                        }`}
                      >
                        {c.isActive ? "Deactivate" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
