export const CREDIT_TOPUP_EVENT = "sabuji:open-credit-topup";

export function requestCreditTopUp(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(CREDIT_TOPUP_EVENT));
}
