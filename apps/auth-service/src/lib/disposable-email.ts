/** Domains blocked for partner signup / OTP (align with clients-service pulse validation). */
const DOMAINS = new Set(
  [
    "yopmail.com",
    "guerrillamail.com",
    "tempmail.com",
    "mailinator.com",
    "throwaway.email",
    "temp-mail.org",
    "10minutemail.com",
    "trashmail.com",
    "sharklasers.com",
    "guerrillamailblock.com",
    "grr.la",
    "dispostable.com",
    "maildrop.cc",
    "fakeinbox.com",
    "tempail.com",
    "tempr.email",
    "discard.email",
    "mailnesia.com",
    "getnada.com",
    "emailondeck.com",
    "mohmal.com",
    "burnermail.io",
    "guerrillamail.info",
    "guerrillamail.net",
    "guerrillamail.org",
    "spam4.me",
    "trashmail.net",
    "yopmail.fr",
    "yopmail.net",
  ].map((d) => d.toLowerCase())
);

export function isDisposableSignupEmail(email: string): boolean {
  const at = email.lastIndexOf("@");
  if (at < 0) return false;
  return DOMAINS.has(email.slice(at + 1).trim().toLowerCase());
}
