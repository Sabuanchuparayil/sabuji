import { classifyPublishError, type PublishErrorCode } from "./publish-error-classifier";
import { PUBLISH_QUEUE_MAX_ATTEMPTS } from "./publish-queue-settings";

export type PublishQueueAttemptContext = {
  /** BullMQ `attemptsStarted` when the job enters active processing (1-based). */
  attemptsStarted?: number;
  /** From `job.opts.attempts` — defaults when queued via `addPublishJob`. */
  maxAttempts?: number;
};

/** When true, this run is exactly the configured last Bull attempt — treat like "no more retries". */
export function isFinalPublishQueueAttempt(ctx?: PublishQueueAttemptContext): boolean {
  const max = ctx?.maxAttempts ?? PUBLISH_QUEUE_MAX_ATTEMPTS;
  const started = ctx?.attemptsStarted;
  if (started === undefined) return true;
  return Math.max(1, started) >= Math.max(1, max);
}

/** Retryable infra/quota failures that should avoid marking clients content failed until Bull exhausts retries. */
export function shouldDeferTransientClientsContentFailure(
  code: PublishErrorCode,
  ctx?: PublishQueueAttemptContext,
): boolean {
  return (code === "RATE_LIMIT" || code === "TRANSIENT") && !isFinalPublishQueueAttempt(ctx);
}

export function resolvedPublishAttemptMaxAttempts(ctx?: PublishQueueAttemptContext): number {
  const m = ctx?.maxAttempts ?? PUBLISH_QUEUE_MAX_ATTEMPTS;
  return Math.max(1, m);
}

export function transientPublishFailuresShouldSkipNotify(opts: {
  attemptsStarted?: number;
  maxAttempts?: number;
  errorMessage: string;
}): boolean {
  const max = Math.max(1, opts.maxAttempts ?? PUBLISH_QUEUE_MAX_ATTEMPTS);
  if (opts.attemptsStarted === undefined) return false;
  const started = Math.max(1, opts.attemptsStarted);
  if (started >= max) return false;
  const code = classifyPublishError(opts.errorMessage);
  return code === "RATE_LIMIT" || code === "TRANSIENT";
}
