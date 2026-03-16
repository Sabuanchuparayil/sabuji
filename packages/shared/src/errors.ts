/**
 * Structured error taxonomy for consistent error responses across all services.
 * Each error has a code, HTTP status, and user-facing message.
 */

export interface AppError {
  code: string;
  status: number;
  message: string;
  details?: Record<string, unknown>;
}

export const ErrorCodes = {
  // Authentication & Authorization (4xx)
  UNAUTHORIZED: { code: "UNAUTHORIZED", status: 401, message: "Authentication required" },
  TOKEN_EXPIRED: { code: "TOKEN_EXPIRED", status: 401, message: "Session expired. Please sign in again." },
  TOKEN_INVALID: { code: "TOKEN_INVALID", status: 401, message: "Invalid authentication token" },
  FORBIDDEN: { code: "FORBIDDEN", status: 403, message: "Insufficient permissions" },
  TENANT_MISMATCH: { code: "TENANT_MISMATCH", status: 403, message: "Access denied — resource belongs to another organization" },

  // Validation (400)
  VALIDATION_ERROR: { code: "VALIDATION_ERROR", status: 400, message: "Invalid input" },
  MISSING_FIELD: { code: "MISSING_FIELD", status: 400, message: "Required field missing" },
  INVALID_FORMAT: { code: "INVALID_FORMAT", status: 400, message: "Invalid data format" },

  // Resource (404, 409, 410)
  NOT_FOUND: { code: "NOT_FOUND", status: 404, message: "Resource not found" },
  ALREADY_EXISTS: { code: "ALREADY_EXISTS", status: 409, message: "Resource already exists" },
  EXPIRED: { code: "EXPIRED", status: 410, message: "Resource has expired" },

  // Rate limiting (429)
  RATE_LIMITED: { code: "RATE_LIMITED", status: 429, message: "Too many requests. Please try again later." },

  // Credits/Billing
  INSUFFICIENT_CREDITS: { code: "INSUFFICIENT_CREDITS", status: 402, message: "Insufficient credits for this action" },
  PLAN_LIMIT_REACHED: { code: "PLAN_LIMIT_REACHED", status: 402, message: "Plan limit reached" },

  // Service (5xx)
  INTERNAL_ERROR: { code: "INTERNAL_ERROR", status: 500, message: "Internal server error" },
  SERVICE_UNAVAILABLE: { code: "SERVICE_UNAVAILABLE", status: 503, message: "Service temporarily unavailable" },
  AI_ERROR: { code: "AI_ERROR", status: 502, message: "AI service returned an error" },
  DOWNSTREAM_ERROR: { code: "DOWNSTREAM_ERROR", status: 502, message: "Downstream service error" },
} as const;

export type ErrorCode = keyof typeof ErrorCodes;

export function createAppError(code: ErrorCode, overrides?: { message?: string; details?: Record<string, unknown> }): AppError {
  const base = ErrorCodes[code];
  return {
    ...base,
    message: overrides?.message ?? base.message,
    details: overrides?.details,
  };
}

/**
 * Express error response helper.
 * Usage: sendError(res, "VALIDATION_ERROR", { message: "Email is invalid", details: { field: "email" } })
 */
export function sendError(
  res: { status: (s: number) => { json: (body: unknown) => unknown } },
  code: ErrorCode,
  overrides?: { message?: string; details?: Record<string, unknown> }
): unknown {
  const err = createAppError(code, overrides);
  return res.status(err.status).json({ error: err.message, code: err.code, details: err.details });
}
