"use client";

import { useAgencyMe } from "@/hooks/useAgencyMe";
import { CREDIT_WEIGHTS_PUBLIC } from "@/lib/plans-public-fallback";

export function useCreditCost(action: string, count = 1) {
  const { data } = useAgencyMe();
  const agency = data?.agency;
  const exempt = agency?.creditExempt === true;
  const balance = typeof agency?.credits === "number" ? agency.credits : null;
  const unit = CREDIT_WEIGHTS_PUBLIC.find((row) => row.action === action)?.credits ?? 0;
  const cost = Math.max(0, unit * Math.max(1, count));
  const short = !exempt && balance != null && cost > balance;
  return { cost, balance, exempt, short, loaded: Boolean(agency) };
}
