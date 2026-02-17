/**
 * Wrapper around fetch() that automatically adds the CSRF token header.
 * Import and use this instead of raw fetch() for all state-changing requests.
 *
 * Usage:
 *   import { apiFetch } from '@/lib/fetchWithCsrf';
 *   const res = await apiFetch('/api/clients', { method: 'POST', body: JSON.stringify(data) });
 */

function getCsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)csrf-token=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export async function apiFetch(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  const csrfToken = getCsrfToken();
  const headers = new Headers(init?.headers);

  if (csrfToken && !headers.has('x-csrf-token')) {
    headers.set('x-csrf-token', csrfToken);
  }

  // Default content-type for JSON bodies (unless it's FormData)
  if (
    init?.body &&
    typeof init.body === 'string' &&
    !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json');
  }

  return fetch(input, { ...init, headers });
}

/**
 * For FormData uploads (no Content-Type header — browser sets multipart boundary).
 */
export async function apiUpload(
  input: RequestInfo | URL,
  formData: FormData,
  init?: RequestInit
): Promise<Response> {
  const csrfToken = getCsrfToken();
  const headers = new Headers(init?.headers);

  if (csrfToken && !headers.has('x-csrf-token')) {
    headers.set('x-csrf-token', csrfToken);
  }

  return fetch(input, {
    ...init,
    method: init?.method || 'POST',
    headers,
    body: formData,
  });
}
