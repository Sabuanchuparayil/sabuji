"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { Dialog } from "@/components/ui/Dialog";
import { notify } from "@/lib/notify";
import { invalidateAgencyMe } from "@/hooks/useAgencyMe";
import { CREDIT_PACKS } from "@/lib/plans-public-fallback";
import { loginRedirectFor, startCreditTopUp } from "@/lib/billing/start-credit-topup";
import { CREDIT_TOPUP_EVENT } from "@/lib/billing/credit-topup-events";

export function TopUpDialog() {
  const apiFetch = useDashboardFetch();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);

  useEffect(() => {
    const openDialog = () => {
      setError(null);
      setOpen(true);
    };
    window.addEventListener(CREDIT_TOPUP_EVENT, openDialog);
    return () => window.removeEventListener(CREDIT_TOPUP_EVENT, openDialog);
  }, []);

  // Stripe sends the user back to the page they started on. The Usage page reports its own result.
  // Credits are granted by the Stripe webhook, which can land after the redirect, so refetch the balance a few times.
  useEffect(() => {
    const url = new URL(window.location.href);
    const result = url.searchParams.get("topup");
    if (!result) return;
    if (result === "success") {
      for (const ms of [0, 2_000, 5_000, 10_000, 20_000]) window.setTimeout(invalidateAgencyMe, ms);
    }
    if (url.pathname !== "/dashboard/usage") {
      if (result === "success") notify.success("Payment received. Your credits will show in a few seconds.");
      if (result === "cancelled") notify.info("Checkout cancelled. No credits were charged.");
      url.searchParams.delete("topup");
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    }
  }, []);

  const close = useCallback(() => {
    if (loadingId) return;
    setOpen(false);
  }, [loadingId]);

  const buy = async (packId: string) => {
    setLoadingId(packId);
    setError(null);
    const returnPath = `${window.location.pathname}${window.location.search}`;
    const failure = await startCreditTopUp(apiFetch, packId, returnPath);
    if (!failure) return;
    setLoadingId(null);
    if (failure.status === 401) {
      router.push(loginRedirectFor(returnPath));
      return;
    }
    setError(
      failure.status === 403
        ? "Only someone with billing access can buy credits. Ask your agency owner to top up."
        : failure.message,
    );
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Add credits"
      description="This action needs more credits than you have. Buy a pack and you will come back to this page."
      maxWidth="max-w-md"
    >
      <ul className="mt-4 space-y-2">
        {CREDIT_PACKS.map((pack) => (
          <li key={pack.id}>
            <button
              type="button"
              disabled={loadingId != null}
              onClick={() => void buy(pack.id)}
              className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-left text-sm hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <span>
                {pack.name}
                <span className="block text-xs text-slate-500">{pack.credits} credits</span>
              </span>
              <span>{loadingId === pack.id ? "Redirecting…" : `$${(pack.priceCents / 100).toFixed(0)}`}</span>
            </button>
          </li>
        ))}
      </ul>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      ) : null}
    </Dialog>
  );
}
