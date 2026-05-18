import { NextRequest, NextResponse } from 'next/server';

/**
 * CSRF protection using signed double-submit cookie pattern.
 * Uses Web Crypto API so this runs in Edge (middleware) runtime.
 *
 * How it works:
 * 1. The middleware sets a `csrf-token` cookie with a random token on every response
 *    (if not already present).
 * 2. State-changing requests (POST/PUT/PATCH/DELETE) must include the token
 *    as an `x-csrf-token` header.
 * 3. The server validates that the header matches the cookie.
 *
 * This is safe because:
 * - An attacker on a different origin cannot read the cookie value
 * - An attacker cannot set custom headers in a cross-origin form submission
 * - The SameSite=Lax cookie prevents cross-site submission with cookies
 */

const CSRF_COOKIE = 'csrf-token';
const CSRF_HEADER = 'x-csrf-token';
const TOKEN_LENGTH = 32;

export function generateCsrfToken(): string {
  const bytes = new Uint8Array(TOKEN_LENGTH);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function getCsrfTokenFromCookie(request: NextRequest): string | null {
  return request.cookies.get(CSRF_COOKIE)?.value ?? null;
}

export function getCsrfTokenFromHeader(request: NextRequest): string | null {
  return request.headers.get(CSRF_HEADER);
}

/**
 * Validate CSRF token for state-changing requests.
 * Returns null if valid, or an error response if invalid.
 */
export function validateCsrf(request: NextRequest): NextResponse | null {
  const method = request.method.toUpperCase();
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return null;

  const pathname = new URL(request.url).pathname;
  if (pathname.startsWith('/api/auth/callback') || pathname === '/api/auth/providers') return null;

  // Login/signup are credential-based and rate-limited; exempt from CSRF
  // to avoid blocking the very first login when csrf-token cookie hasn't been set yet.
  if (pathname === '/api/login') return null;
  if (pathname === '/api/auth/login' || pathname === '/api/auth/signup') return null;
  if (pathname.startsWith('/api/auth/signup/')) return null;
  if (pathname === '/api/auth/forgot-password' || pathname === '/api/auth/reset-password') return null;
  if (pathname === '/api/auth/refresh') return null;
  if (pathname === '/api/auth/signout') return null;
  if (pathname.startsWith('/api/auth/oauth/')) return null;
  if (pathname.startsWith('/api/auth/signin')) return null;

  // Public endpoints called before CSRF cookie may be set
  if (pathname.startsWith('/api/public/')) return null;

  // Webhooks use their own signature verification (Stripe HMAC)
  if (pathname.startsWith('/api/billing/webhook')) return null;

  // Cron jobs use Bearer CRON_SECRET, not browser cookies
  if (pathname.startsWith('/api/cron/')) return null;

  if (!pathname.startsWith('/api/')) return null;

  const cookieToken = getCsrfTokenFromCookie(request);
  const headerToken = getCsrfTokenFromHeader(request);

  if (!cookieToken || !headerToken) {
    return NextResponse.json(
      { error: 'Missing CSRF token' },
      { status: 403 }
    );
  }

  // Constant-time comparison to prevent timing attacks (Edge-compatible)
  if (cookieToken.length !== headerToken.length) {
    return NextResponse.json(
      { error: 'Invalid CSRF token' },
      { status: 403 }
    );
  }

  const enc = new TextEncoder();
  const a = enc.encode(cookieToken);
  const b = enc.encode(headerToken);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  if (diff !== 0) {
    return NextResponse.json(
      { error: 'Invalid CSRF token' },
      { status: 403 }
    );
  }

  return null; // valid
}

/**
 * Set CSRF cookie on a response if not already present.
 */
export function ensureCsrfCookie(
  request: NextRequest,
  response: NextResponse
): NextResponse {
  const existing = request.cookies.get(CSRF_COOKIE);
  if (!existing) {
    const token = generateCsrfToken();
    response.cookies.set(CSRF_COOKIE, token, {
      httpOnly: false,  // Must be readable by JS to send in header
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24, // 24 hours
    });
  }
  return response;
}
