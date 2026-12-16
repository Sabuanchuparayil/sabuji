const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const INVALID_CONTACT_EMAIL_MESSAGE = "Enter a valid business contact email.";

/** Contact email is optional; when present it must look like an address. Matches clients-service. */
export function isValidOptionalEmail(value: string | null | undefined): boolean {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" || EMAIL_RE.test(trimmed);
}
