const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE = /^https?:\/\/.+/i;

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email) && email.length <= 320;
}

export function isValidUrl(url: string): boolean {
  return URL_RE.test(url) && url.length <= 2048;
}

export function isValidTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

const SUPPORTED_CURRENCIES = new Set([
  "USD", "EUR", "GBP", "INR", "AUD", "CAD", "JPY", "SGD", "AED", "BRL", "MXN", "CHF", "SEK", "NOK", "DKK", "NZD", "ZAR", "HKD", "KRW", "TWD",
]);

export function isValidCurrency(code: string): boolean {
  return SUPPORTED_CURRENCIES.has(code.toUpperCase());
}

export function sanitizeString(input: string, maxLength: number): string {
  return input.trim().slice(0, maxLength);
}

export function parsePaginationParams(query: { page?: string; limit?: string }, defaults?: { limit?: number; maxLimit?: number }): { page: number; limit: number; skip: number } {
  const maxLimit = defaults?.maxLimit ?? 100;
  const defaultLimit = defaults?.limit ?? 50;
  const page = Math.max(1, parseInt(query.page ?? "1", 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit ?? String(defaultLimit), 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}
