/** Disposable / temp email domains — block for Pulse lead capture */
export const DISPOSABLE_EMAIL_DOMAINS = new Set(
  [
    "yopmail.com",
    "guerrillamail.com",
    "tempmail.com",
    "mailinator.com",
    "throwaway.email",
    "10minutemail.com",
    "trashmail.com",
    "sharklasers.com",
    "guerrillamailblock.com",
    "dispostable.com",
    "maildrop.cc",
    "temp-mail.org",
    "fakeinbox.com",
    "getnada.com",
    "emailondeck.com",
    "tempail.com",
    "mohmal.com",
    "burnermail.io",
    "guerrillamail.info",
    "grr.la",
    "guerrillamail.net",
    "guerrillamail.org",
    "spam4.me",
    "trashmail.net",
    "yopmail.fr",
    "yopmail.net",
    "tempr.email",
    "discard.email",
    "mailnesia.com",
  ].map((d) => d.toLowerCase())
);

export function isDisposableEmailDomain(email: string): boolean {
  const at = email.lastIndexOf("@");
  if (at < 0) return false;
  const domain = email.slice(at + 1).trim().toLowerCase();
  return DISPOSABLE_EMAIL_DOMAINS.has(domain);
}

/** Country dial codes + expected national mobile digit length (excluding country code) */
export const COUNTRY_PHONE_RULES: Record<string, { digits: number; label: string }> = {
  UAE: { digits: 9, label: "UAE" },
  INDIA: { digits: 10, label: "India" },
  KSA: { digits: 9, label: "KSA" },
  UK: { digits: 10, label: "UK" },
  US: { digits: 10, label: "US" },
  PAKISTAN: { digits: 10, label: "Pakistan" },
  BANGLADESH: { digits: 10, label: "Bangladesh" },
  OTHER: { digits: 0, label: "Other" },
};

export function normalizePhoneDigits(phone: string): string {
  return phone.replace(/\D/g, "");
}

/**
 * Strips international prefix from full digits using the dial code (e.g. +971).
 * For OTHER, returns all digits (caller validates length 8–15).
 */
export function nationalDigitsFromInternational(
  fullPhoneDigits: string,
  countryCode: string,
  country: string
): string {
  const all = normalizePhoneDigits(fullPhoneDigits);
  if (country === "OTHER") return all;
  const cc = normalizePhoneDigits(countryCode.replace(/^\+/, ""));
  if (cc.length > 0 && all.startsWith(cc)) return all.slice(cc.length);
  return all;
}

/**
 * Validates national number length for selected country.
 * For OTHER, accept 8–15 digits total.
 */
export function validatePhoneForCountry(country: string, nationalDigits: string): boolean {
  const rule = COUNTRY_PHONE_RULES[country] ?? COUNTRY_PHONE_RULES.OTHER;
  if (country === "OTHER" || rule.digits === 0) {
    return nationalDigits.length >= 8 && nationalDigits.length <= 15;
  }
  return nationalDigits.length === rule.digits;
}

export function generateConfirmCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 4; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}
