export { CANONICAL_SITE_ORIGIN, publicAppOrigin } from "./site";
export { getServiceUrl, getRequiredEnv } from "./env";
export { defaultTransactionalFromHeader } from "./transactional-email-from";
export {
  sendPlunkTransactional,
  probePlunkBaseUrl,
  DEFAULT_PLUNK_BASE_URL,
  NEXT_PLUNK_BASE_URL,
  type PlunkSendInput,
  type PlunkSendResult,
} from "./plunk-email";
export { encrypt, decrypt, looksEncrypted } from "./encryption";
export {
  emailWrapper,
  emailHeading,
  emailParagraph,
  emailMutedText,
  emailDivider,
  emailCodeBlock,
  emailStatsTable,
  emailAlertBox,
  ctaButton,
  CTA_BUTTON_STYLE,
  type EmailTemplateOptions,
} from "./email-template";
export {
  getAiConfig,
  getSystemAiConfig,
  parseAiConfigResponse,
  DEFAULT_CLAUDE_MODEL,
  type AiAction,
  type AiConfig,
} from "./ai-config";
export { normalizeGeminiModelId, DEFAULT_GEMINI_API_MODEL } from "./gemini-model";
export { baseLogger, svcLog, childLogger, correlationIdMiddleware, requestLogMiddleware, reportError, type Logger } from "./logger";
export { isValidEmail, isValidUrl, isValidTimezone, isValidCurrency, sanitizeString, parsePaginationParams } from "./validation";
export { validatePassword, PASSWORD_REQUIREMENTS_SUMMARY, type PasswordValidation } from "./password-policy";
export { renderActionEmail } from "./render-action-email";
export { ACTION_EMAIL_SLUGS, type ActionEmailSlug } from "./action-email-slugs";
export { ErrorCodes, createAppError, sendError, type AppError, type ErrorCode } from "./errors";
export { validateRequired, validateEmail, validateLength, validatePagination, validateEnum, sanitize, checkTenantIsolation } from "./schemas";
export { enableGracefulShutdown } from "./graceful-shutdown";
export { CircuitBreaker, getCircuitBreaker } from "./circuit-breaker";
export { requestTimeout, extendRequestTimeout } from "./request-timeout";

// NOTE: ssrf-guard and tracing are NOT exported here because they use Node.js-only
// modules (dns, @opentelemetry/*) that cannot be bundled by Next.js/Turbopack.
// Backend services should import them directly:
//   import { checkSsrf, assertSafeUrl } from "@sabuji/shared/dist/ssrf-guard";
//   import { initTracing } from "@sabuji/shared/dist/tracing";
