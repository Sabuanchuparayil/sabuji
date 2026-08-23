const DEFAULT_SALES_EMAIL = "sales@sabujipro.com";

export const ENTERPRISE_SALES_SUBJECT = "Enterprise plan inquiry";

/** Enterprise / custom plan inquiry — uses NEXT_PUBLIC_SALES_CONTACT_EMAIL when set. */
export function salesContactEmail(): string {
  const raw = typeof process.env.NEXT_PUBLIC_SALES_CONTACT_EMAIL === "string"
    ? process.env.NEXT_PUBLIC_SALES_CONTACT_EMAIL.trim()
    : "";
  return raw.includes("@") ? raw : DEFAULT_SALES_EMAIL;
}

/** Fallback for clients that are not Gmail in the browser. */
export function enterprisePlanMailto(): string {
  const subj = encodeURIComponent(ENTERPRISE_SALES_SUBJECT);
  return `mailto:${salesContactEmail()}?subject=${subj}`;
}

/**
 * Opens Gmail’s full mailbox with a compose draft overlay.
 *
 * Do not use `mailto:` or `source=mailto` / `tf=cm` here. Chrome’s Gmail
 * protocol handler turns those into a compose-only tab; discarding the draft
 * then calls window.close() and kills the tab.
 */
export function enterprisePlanSalesHref(): string {
  const to = encodeURIComponent(salesContactEmail());
  const su = encodeURIComponent(ENTERPRISE_SALES_SUBJECT);
  const body = encodeURIComponent(
    "Hi Sabuji sales team,\n\nI’d like to discuss an Enterprise plan.\n",
  );
  return `https://mail.google.com/mail/u/0/?to=${to}&su=${su}&body=${body}#inbox?compose=new`;
}

export const SALES_COMPOSE_LINK_ATTRS = {
  target: "_blank",
  rel: "noopener noreferrer",
} as const;
