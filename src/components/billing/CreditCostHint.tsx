"use client";

import { requestCreditTopUp } from "@/lib/billing/credit-topup-events";
import { useCreditCost } from "@/hooks/use-credit-cost";

export function CreditCostHint({
  action,
  count = 1,
}: {
  action: string;
  count?: number;
}) {
  const { cost, balance, exempt, short, loaded } = useCreditCost(action, count);
  if (!loaded || exempt || cost <= 0) return null;

  return (
    <p className="text-xs text-slate-500 dark:text-slate-400">
      Uses {cost} {cost === 1 ? "credit" : "credits"}
      {balance != null ? `, ${balance} left` : ""}.{" "}
      {short ? (
        <button type="button" className="font-medium underline" onClick={requestCreditTopUp}>
          Top up
        </button>
      ) : null}
    </p>
  );
}
