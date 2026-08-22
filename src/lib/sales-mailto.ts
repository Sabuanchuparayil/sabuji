const DEFAULT_SALES_EMAIL = "sales@sabujipro.com";

/** Enterprise / custom plan inquiry — uses NEXT_PUBLIC_SALES_CONTACT_EMAIL when set. */
export function salesContactEmail(): string {
  const raw = typeof process.env.NEXT_PUBLIC_SALES_CONTACT_EMAIL === "string"
    ? process.env.NEXT_PUBLIC_SALES_CONTACT_EMAIL.trim()
    : "";
  return raw.includes("@") ? raw : DEFAULT_SALES_EMAIL;
}

export function enterprisePlanMailto(): string {
  const subj = encodeURIComponent("Enterprise plan inquiry");
  return `mailto:${salesContactEmail()}?subject=${subj}`;
}
