/**
 * Fetch wrapper with timeout and optional retry for outbound platform API calls.
 * Prevents requests from hanging indefinitely.
 */
export async function fetchWithTimeout(
  url: string,
  init?: RequestInit & { timeoutMs?: number },
): Promise<Response> {
  const timeoutMs = init?.timeoutMs ?? 30_000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const { timeoutMs: _, ...fetchInit } = init ?? {};
    return await fetch(url, {
      ...fetchInit,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchWithRetry(
  url: string,
  init?: RequestInit & { timeoutMs?: number; retries?: number; retryDelayMs?: number },
): Promise<Response> {
  const maxRetries = init?.retries ?? 2;
  const baseDelay = init?.retryDelayMs ?? 1000;
  let lastError: Error | undefined;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetchWithTimeout(url, init);
      if (res.ok || res.status < 500) return res;
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, baseDelay * Math.pow(2, attempt)));
        continue;
      }
      return res;
    } catch (e) {
      lastError = e instanceof Error ? e : new Error(String(e));
      if (e instanceof DOMException && e.name === "AbortError") {
        lastError = new Error(`Request timed out after ${init?.timeoutMs ?? 30000}ms: ${url}`);
      }
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, baseDelay * Math.pow(2, attempt)));
        continue;
      }
    }
  }
  throw lastError ?? new Error(`fetchWithRetry exhausted for ${url}`);
}
