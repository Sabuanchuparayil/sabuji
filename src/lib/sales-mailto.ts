/** Enterprise / custom plan inquiry — uses NEXT_PUBLIC_SALES_CONTACT_EMAIL when set. */
export function enterprisePlanMailto(): string {
  const subj = encodeURIComponent("Enterprise plan inquiry");
  const raw = typeof process.env.NEXT_PUBLIC_SALES_CONTACT_EMAIL === "string"
    ? process.env.NEXT_PUBLIC_SALES_CONTACT_EMAIL.trim()
    : "";
  if (raw.includes("@")) {
    return `mailto:${raw}?subject=${subj}`;
  }
  return `mailto:?subject=${subj}`;
}
