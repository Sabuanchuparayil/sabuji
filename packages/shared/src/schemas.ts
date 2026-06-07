/**
 * Input validation schemas using lightweight runtime checks.
 * These replace ad-hoc validation across services with reusable,
 * composable validators that produce structured error messages.
 */

type ValidationResult<T> = { valid: true; data: T } | { valid: false; errors: { field: string; message: string }[] };

/** Validate that required string fields are present and non-empty */
export function validateRequired(body: Record<string, unknown>, fields: string[]): ValidationResult<Record<string, string>> {
  const errors: { field: string; message: string }[] = [];
  const data: Record<string, string> = {};

  for (const field of fields) {
    const val = body[field];
    if (val === undefined || val === null || (typeof val === "string" && val.trim() === "")) {
      errors.push({ field, message: `${field} is required` });
    } else {
      data[field] = typeof val === "string" ? val.trim() : String(val);
    }
  }

  return errors.length > 0 ? { valid: false, errors } : { valid: true, data };
}

/** Validate email format */
export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 320;
}

/** Validate that a string is within length bounds */
export function validateLength(value: string, min: number, max: number): boolean {
  return value.length >= min && value.length <= max;
}

/** Validate pagination parameters */
export function validatePagination(query: { page?: string; limit?: string }, maxLimit = 100): { page: number; limit: number; skip: number } {
  const page = Math.max(1, parseInt(query.page ?? "1", 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit ?? "50", 10) || 50));
  return { page, limit, skip: (page - 1) * limit };
}

/** Validate that a value is one of allowed values */
export function validateEnum<T extends string>(value: string, allowed: readonly T[]): value is T {
  return (allowed as readonly string[]).includes(value);
}

/** Sanitize string: trim, truncate, and remove control characters */
export function sanitize(input: string, maxLength: number): string {
  // eslint-disable-next-line no-control-regex
  return input.trim().replace(/[\x00-\x1F\x7F]/g, "").slice(0, maxLength);
}

/**
 * Express middleware factory for tenant isolation checks.
 * Verifies the requesting user's agencyId matches the resource's agencyId.
 */
export function checkTenantIsolation(
  getResourceAgencyId: (req: unknown) => string | null | undefined,
  getUserAgencyId: (req: unknown) => string | null | undefined,
  isAdmin: (req: unknown) => boolean
): (req: unknown, res: { status: (s: number) => { json: (body: unknown) => unknown } }, next: () => void) => void {
  return (req, res, next) => {
    if (isAdmin(req)) return next();
    const resourceAgency = getResourceAgencyId(req);
    const userAgency = getUserAgencyId(req);
    if (!resourceAgency || !userAgency || resourceAgency !== userAgency) {
      return res.status(403).json({ error: "Access denied — resource belongs to another organization", code: "TENANT_MISMATCH" });
    }
    next();
  };
}
