import { NextRequest, NextResponse } from "next/server";
import { extractToken } from "@/lib/extract-token";
import { getBaseUrl } from "@/lib/env";
import {
  checkoutErrorCode,
  safeBillingReturnTo,
  withSearchParams,
} from "@/lib/billing-checkout-links";

export {
  BILLING_CHECKOUT_ERROR_MESSAGES,
  addonCheckoutNavUrl,
  checkoutErrorCode,
  creditPackCheckoutNavUrl,
  messageForCheckoutError,
  safeBillingReturnTo,
  subscriptionCheckoutNavUrl,
  withSearchParams,
} from "@/lib/billing-checkout-links";

function checkoutOrigin(req: NextRequest): string {
  return getBaseUrl().replace(/\/$/, "") || req.nextUrl.origin;
}

export function checkoutLoginRedirect(req: NextRequest, resumePath: string): NextResponse {
  const login = new URL("/auth/login", checkoutOrigin(req));
  login.searchParams.set("callbackUrl", resumePath);
  login.searchParams.set("reason", "purchase");
  return NextResponse.redirect(login, 303);
}

export function checkoutErrorRedirect(req: NextRequest, code: string): NextResponse {
  const returnTo = safeBillingReturnTo(req.nextUrl.searchParams.get("returnTo"));
  const dest = new URL(withSearchParams(returnTo, { checkoutError: code }), checkoutOrigin(req));
  return NextResponse.redirect(dest, 303);
}

/** Headers the inner POST needs for auth and per-client rate limits (`getClientIp`). */
const CHECKOUT_POST_FORWARD_HEADERS = [
  "cookie",
  "authorization",
  "x-forwarded-for",
  "x-real-ip",
] as const;

function headersForInternalCheckoutPost(req: NextRequest): Headers {
  const headers = new Headers();
  for (const name of CHECKOUT_POST_FORWARD_HEADERS) {
    const value = req.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set("content-type", "application/json");
  return headers;
}

/**
 * Cookie-safe checkout for marketing pages: GET navigations send httpOnly cookies
 * (XHR often does not on this host). Guests go to sign-in; 401 never becomes a toast.
 */
export async function navigationalCheckout(
  req: NextRequest,
  opts: {
    resumeParams: Record<string, string>;
    postBody: Record<string, unknown>;
    postHandler: (req: NextRequest) => Promise<Response>;
  },
): Promise<NextResponse> {
  const returnTo = safeBillingReturnTo(req.nextUrl.searchParams.get("returnTo"));
  const resume = withSearchParams(returnTo, opts.resumeParams);

  if (!extractToken(req)) {
    return checkoutLoginRedirect(req, resume);
  }

  const postReq = new NextRequest(req.url, {
    method: "POST",
    headers: headersForInternalCheckoutPost(req),
    body: JSON.stringify(opts.postBody),
  });

  const jsonRes = await opts.postHandler(postReq);
  if (jsonRes.status === 401) {
    return checkoutLoginRedirect(req, resume);
  }

  const data = (await jsonRes.json().catch(() => ({}))) as { url?: string; error?: string };
  if (jsonRes.ok && typeof data.url === "string" && data.url) {
    try {
      const stripeOrCheckout = new URL(data.url);
      if (stripeOrCheckout.protocol === "https:" || stripeOrCheckout.protocol === "http:") {
        return NextResponse.redirect(stripeOrCheckout, 303);
      }
    } catch {
      /* fall through to error redirect */
    }
  }

  return checkoutErrorRedirect(req, checkoutErrorCode(jsonRes.status, data.error));
}
