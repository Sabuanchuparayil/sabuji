/** Single source for publish-queue knobs (Bull retries + backoff). */

export const PUBLISH_QUEUE_MAX_ATTEMPTS = 5;

export const PUBLISH_QUEUE_INITIAL_BACKOFF_MS = 45_000;
