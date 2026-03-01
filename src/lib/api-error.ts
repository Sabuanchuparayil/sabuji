/**
 * Parse API error response into a user-friendly message.
 * Handles common codes: 402 (credits), 429 (rate limit), 503 (service unavailable).
 */
export function parseApiError(res: Response, data: { error?: string; code?: string; retryAfter?: number }): string {
  const msg = data?.error ?? "Something went wrong";
  if (res.status === 402) return msg.includes("credit") ? msg : "Insufficient credits. Check Usage & billing.";
  if (res.status === 429) {
    const retry = data?.retryAfter;
    return retry
      ? `Too many requests. Please try again in ${retry} seconds.`
      : "Too many requests. Please try again in a few minutes.";
  }
  if (res.status === 503) return msg && msg !== "Something went wrong" ? msg : "Service temporarily unavailable. Please try again.";
  return msg;
}
