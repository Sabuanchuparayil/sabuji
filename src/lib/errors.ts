/**
 * Unified API error handling for the frontend.
 *
 * Single source of truth for mapping HTTP responses → user-facing messages.
 * Supersedes the previous split between messageFromApi() and parseApiError().
 */
import { notify } from '@/lib/notify';

const STATUS_MESSAGES: Record<number, string> = {
  400: 'Invalid request. Please check your input.',
  401: 'Session expired. Please sign in again.',
  402: 'Insufficient credits. Contact your admin or check Credits & Plans.',
  403: 'You don\u2019t have permission to do this.',
  404: 'The requested item was not found.',
  409: 'Conflict \u2014 this item may have already been modified.',
  422: 'The data provided could not be processed.',
  429: 'Too many requests. Please wait a moment and try again.',
  500: 'Something went wrong on our end. Please try again.',
  502: 'Service temporarily unreachable. Please try again in a moment.',
  503: 'Service temporarily unavailable. Please try again.',
};

export function messageForStatus(status: number): string {
  return STATUS_MESSAGES[status] ?? 'Something went wrong. Please try again.';
}

/** BFF proxy errors (see `src/lib/proxy-to-clients.ts`) — surfaced so operators can fix Railway env. */
function messageForBffProxyCode(code: string | undefined): string | null {
  if (code === 'SERVICE_CONFIG_MISSING') {
    return 'Server configuration: CLIENTS_SERVICE_URL is not set on the BFF (or is invalid). In Railway, open the bff service → Variables and set it to your public clients-service HTTPS URL (origin only, no path).';
  }
  if (code === 'SERVICE_UNREACHABLE') {
    return 'Could not reach clients-service from the BFF. Check CLIENTS_SERVICE_URL matches the live clients-service URL, redeploy the BFF, and confirm clients-service is running (GET /health).';
  }
  return null;
}

/**
 * Derive a user-facing error message from an HTTP status and optional response body.
 *
 * Handles special cases:
 *   402 → always show credits copy unless the server already mentions "credit"
 *   429 → fixed copy + optional retry-after countdown
 *   503 → prefer server message when meaningful, else fixed copy
 */
export function messageFromApi(
  status: number,
  bodyError?: string | null,
  opts?: { retryAfter?: number; code?: string },
): string {
  if (status === 503) {
    const proxyMsg = messageForBffProxyCode(opts?.code);
    if (proxyMsg) return proxyMsg;
  }

  if (status === 429) {
    const secs = opts?.retryAfter;
    return secs
      ? `Too many requests. Please try again in ${secs} seconds.`
      : 'Too many requests. Please wait a moment and try again.';
  }

  if (status === 402) {
    if (bodyError && bodyError.toLowerCase().includes('credit')) return bodyError.trim();
    return 'Insufficient credits. Contact your admin or check Credits & Plans.';
  }

  if (bodyError && typeof bodyError === 'string' && bodyError.trim()) {
    const trimmed = bodyError.trim();
    if (status === 401 && /^(unauthorized|invalid session|unauthenticated)$/i.test(trimmed)) {
      return 'Please sign in to continue.';
    }
    return trimmed;
  }

  return messageForStatus(status);
}

/**
 * Convenience wrapper: parse an already-received Response + parsed body
 * into a user-facing error string. Identical to messageFromApi but accepts
 * the (Response, data) shape that many call-sites already use.
 */
export function parseApiError(
  res: Response,
  data?: { error?: string; code?: string; retryAfter?: number } | null,
): string {
  return messageFromApi(res.status, data?.error, { retryAfter: data?.retryAfter, code: data?.code });
}

/**
 * Show a toast appropriate for the HTTP error status.
 * 401 → warning style with sign-in hint
 * 429 → warning style with retry info
 * 5xx → error style
 * everything else → error style
 */
export function toastApiError(
  status: number,
  bodyError?: string | null,
  opts?: { retryAfter?: number; description?: string; code?: string },
): void {
  const msg = messageFromApi(status, bodyError, opts);

  if (status === 401) {
    notify.warning(msg, { description: opts?.description, duration: 6000 });
  } else if (status === 429) {
    notify.warning(msg, { description: opts?.description, duration: 8000 });
  } else if (status >= 500) {
    notify.error(msg, { description: opts?.description, duration: 5000 });
  } else {
    notify.error(msg, { description: opts?.description });
  }
}

/**
 * One-liner for the common pattern:
 *   const data = await res.json().catch(() => ({}));
 *   if (!res.ok) { toastApiError(...); return; }
 *
 * Returns the parsed JSON on success, or null on failure (after showing toast).
 */
type ApiErrBody = { error?: string; code?: string; retryAfter?: number };

export async function handleApiResponse<T = unknown>(
  res: Response,
  opts?: { silent?: boolean },
): Promise<T | null> {
  const data = (await res.json().catch(() => ({}))) as ApiErrBody;
  if (res.ok) return data as T;

  if (!opts?.silent) {
    toastApiError(res.status, data.error, { retryAfter: data.retryAfter, code: data.code });
  }
  return null;
}
