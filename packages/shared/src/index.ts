export { CANONICAL_SITE_ORIGIN, publicAppOrigin } from "./site";
export { getServiceUrl, getRequiredEnv } from "./env";
export {
  defaultTransactionalFromHeader,
  sanitizeTransactionalFrom,
  parseEmailFromHeader,
} from "./transactional-email-from";
export {
  sendBrevoTransactional,
  probeBrevoApiKey,
  type BrevoSendInput,
  type BrevoSendResult,
} from "./brevo-email";
export {
  sendResendTransactional,
  probeResendApiKey,
  type ResendSendInput,
  type ResendSendResult,
} from "./resend-email";
export {
  sendPlunkTransactional,
  probePlunkApiKey,
  resolvePlunkSendUrl,
  type PlunkSendInput,
  type PlunkSendResult,
} from "./plunk-email";
export {
  resolveMailerConfig,
  sendTransactionalEmail,
  TRANSACTIONAL_MAILER_SETTING_KEYS,
  type MailerConfig,
  type SettingResolver,
  type TransactionalSendInput,
  type TransactionalSendResult,
} from "./transactional-mailer";
export { encrypt, decrypt, looksEncrypted } from "./encryption";
export {
  resolveProviderApiKey,
  providerPlatformEnvKey,
  type ApiKeySource,
  type ResolveProviderApiKeyOptions,
} from "./api-key-resolver";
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
  filterValidProviders,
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
export { assertProductionConfig, validateProductionConfig, SERVICE_SCOPES, type ProductionConfigResult, type ServiceScope } from "./production-config";
export { internalFetch, type InternalFetchOptions } from "./internal-fetch";
export { DEFAULT_PULSE_AGENT_NAMES } from "./pulse-defaults";

// NOTE: safeFetch is NOT exported here because it depends on ssrf-guard which
// uses Node.js 'dns' module — incompatible with Next.js Edge/Turbopack bundling.
// Backend services should import via the subpath: "@sabuji/shared/safe-fetch"

// NOTE: ssrf-guard and tracing are NOT exported here because they use Node.js-only
// modules (dns, @opentelemetry/*) that cannot be bundled by Next.js/Turbopack.
// Backend services should import them directly:
//   import { checkSsrf, assertSafeUrl } from "@sabuji/shared/dist/ssrf-guard";
//   import { initTracing } from "@sabuji/shared/dist/tracing";
