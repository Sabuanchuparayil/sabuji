export interface FetchWithRetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  retryableStatuses?: number[];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Retries GET/HEAD requests on transient upstream failures (502/503/504).
 * Safe for idempotent reads only — do not use for POST unless the caller ensures idempotency.
 */
export async function fetchWithRetry(
  url: string | URL,
  init: RequestInit = {},
  options: FetchWithRetryOptions = {},
): Promise<Response> {
  const method = (init.method ?? 'GET').toUpperCase();
  const isIdempotentRead = method === 'GET' || method === 'HEAD';
  const { maxRetries = 2, baseDelayMs = 500, retryableStatuses = [502, 503, 504] } = options;

  if (!isIdempotentRead) {
    return fetch(url, init);
  }

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(url, init);
      if (attempt < maxRetries && retryableStatuses.includes(res.status)) {
        await sleep(baseDelayMs * 2 ** attempt);
        continue;
      }
      return res;
    } catch (err) {
      if (attempt === maxRetries) throw err;
      await sleep(baseDelayMs * 2 ** attempt);
    }
  }
  throw new Error('fetchWithRetry: unreachable');
}
