"use client";

import { useCallback, useEffect, useState } from "react";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { notify } from "@/lib/notify";

interface AdAccount {
  id: string;
  rawId: string;
  name: string;
  status: string;
  statusCode: number;
  currency: string;
  fundingSource: string | null;
  disableReason: number | null;
}

interface AdAccountSelectorProps {
  connectionId: string;
  connectionPlatform: string;
  onUpdate?: () => void;
}

export function AdAccountSelector({ connectionId, connectionPlatform, onUpdate }: AdAccountSelectorProps) {
  const apiFetch = useDashboardFetch();
  const [accounts, setAccounts] = useState<AdAccount[]>([]);
  const [currentAccountId, setCurrentAccountId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const platformKey = connectionPlatform.toLowerCase();
  const isMetaPlatform = ["meta", "facebook", "instagram"].includes(platformKey);
  const isCampaignPlatform = platformKey === "google_ads" || platformKey === "tiktok_ads";
  const isAdPlatform = isMetaPlatform || isCampaignPlatform;

  const loadAdAccounts = useCallback(async () => {
    if (!isAdPlatform) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/social/connections/${connectionId}/ad-accounts`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data?.detail ?? data?.error ?? "Failed to load ad accounts");
        return;
      }
      const data = await res.json();
      setAccounts(data.accounts ?? []);
      setCurrentAccountId(data.currentAdAccountId ?? null);
    } catch {
      setError("Network error loading ad accounts");
    } finally {
      setLoading(false);
    }
  }, [apiFetch, connectionId, isAdPlatform]);

  useEffect(() => {
    if (isOpen) {
      loadAdAccounts();
    }
  }, [isOpen, loadAdAccounts]);

  const handleSelectAccount = async (accountId: string) => {
    setSaving(true);
    try {
      const res = await apiFetch(`/api/social/connections/${connectionId}/ad-account`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adAccountId: accountId }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        notify.error(data?.detail ?? data?.error ?? "Failed to update ad account");
        return;
      }
      const data = await res.json();
      setCurrentAccountId(data.adAccountId);
      notify.success(`Ad account set to ${data.adAccountName}`);
      setIsOpen(false);
      onUpdate?.();
    } catch {
      notify.error("Network error updating ad account");
    } finally {
      setSaving(false);
    }
  };

  if (!isAdPlatform) {
    return null;
  }

  const currentAccount = accounts.find((a) => a.id === currentAccountId);
  const statusColors: Record<string, string> = {
    active: "bg-emerald-100 text-emerald-800",
    disabled: "bg-red-100 text-red-800",
    unsettled: "bg-amber-100 text-amber-800",
    unknown: "bg-slate-100 text-slate-600",
  };

  return (
    <div className="mt-3 pt-3 border-t border-slate-100">
      <div className="flex items-center justify-between">
        <div className="text-xs text-slate-500">
          <span className="font-medium">Ad Account:</span>{" "}
          {currentAccountId ? (
            <span className="text-slate-700">{currentAccount?.name ?? currentAccountId}</span>
          ) : (
            <span className="text-amber-600">Not configured</span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="text-xs text-indigo-600 hover:text-indigo-700 font-medium"
        >
          {isOpen ? "Close" : currentAccountId ? "Change" : "Configure"}
        </button>
      </div>

      {isOpen && (
        <div className="mt-3 bg-slate-50 rounded-lg p-3 space-y-3">
          {loading ? (
            <div className="text-xs text-slate-500 text-center py-2">Loading ad accounts...</div>
          ) : error ? (
            <div className="text-xs text-red-600 text-center py-2">
              {error}
              <button
                type="button"
                onClick={loadAdAccounts}
                className="ml-2 text-indigo-600 hover:underline"
              >
                Retry
              </button>
            </div>
          ) : accounts.length === 0 ? (
            <div className="text-xs text-slate-500 text-center py-2">
              No ad accounts found for this connection.
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs text-slate-600">Select an ad account for campaigns:</p>
              {accounts.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => handleSelectAccount(acc.id)}
                  disabled={saving || acc.status !== "active"}
                  className={`w-full flex items-center justify-between p-2 rounded-lg border text-left text-xs transition-colors ${
                    currentAccountId === acc.id
                      ? "border-indigo-300 bg-indigo-50"
                      : acc.status === "active"
                        ? "border-slate-200 bg-white hover:border-indigo-200 hover:bg-indigo-50/50"
                        : "border-slate-200 bg-slate-100 opacity-60 cursor-not-allowed"
                  }`}
                >
                  <div>
                    <div className="font-medium text-slate-800">{acc.name}</div>
                    <div className="text-slate-500">
                      ID: {acc.id} · {acc.currency}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${statusColors[acc.status]}`}>
                      {acc.status}
                    </span>
                    {currentAccountId === acc.id && (
                      <svg className="w-4 h-4 text-indigo-600" fill="currentColor" viewBox="0 0 20 20">
                        <path
                          fillRule="evenodd"
                          d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                    )}
                  </div>
                </button>
              ))}
              {saving && (
                <div className="text-xs text-center text-slate-500 py-1">Updating...</div>
              )}
            </div>
          )}
          <p className="text-[10px] text-slate-400 leading-relaxed">
            {isMetaPlatform
              ? "Ad accounts must be active with a valid payment method in Meta Business Manager."
              : "Choose the account that should own new campaigns. Manager accounts cannot run them."}
          </p>
        </div>
      )}
    </div>
  );
}
