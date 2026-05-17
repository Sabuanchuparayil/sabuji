/** Public support link for marketing/footer (prefers NEXT_PUBLIC_SUPPORT_CONTACT_EMAIL, then sales fallback). */
export function supportMailtoHref(): string {
  const raw =
    typeof process.env.NEXT_PUBLIC_SUPPORT_CONTACT_EMAIL === "string"
      ? process.env.NEXT_PUBLIC_SUPPORT_CONTACT_EMAIL.trim()
      : typeof process.env.NEXT_PUBLIC_SALES_CONTACT_EMAIL === "string"
        ? process.env.NEXT_PUBLIC_SALES_CONTACT_EMAIL.trim()
        : "";
  const addr = raw.includes("@") ? raw : "support@sabujipro.com";
  const subj = encodeURIComponent("Sabuji — Support request");
  return `mailto:${addr}?subject=${subj}`;
}
