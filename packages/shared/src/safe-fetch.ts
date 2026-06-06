import { checkSsrf } from "./ssrf-guard";

const DEFAULT_MAX_REDIRECTS = 5;

export type SafeFetchInit = RequestInit & {
  maxRedirects?: number;
};

export class SafeFetchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SafeFetchError";
  }
}

async function assertSafeRedirectTarget(url: string): Promise<void> {
  const result = await checkSsrf(url);
  if (!result.safe) {
    throw new SafeFetchError(result.reason ?? "URL blocked");
  }
}

function isRedirectStatus(status: number): boolean {
  return status === 301 || status === 302 || status === 303 || status === 307 || status === 308;
}

export async function safeFetch(input: string, init?: SafeFetchInit): Promise<Response> {
  const maxRedirects = init?.maxRedirects ?? DEFAULT_MAX_REDIRECTS;
  const { maxRedirects: _maxRedirects, ...fetchInit } = init ?? {};
  let currentUrl = input;
  let currentInit: RequestInit = { ...fetchInit, redirect: "manual" };

  await assertSafeRedirectTarget(currentUrl);

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const response = await fetch(currentUrl, currentInit);

    if (!isRedirectStatus(response.status)) {
      return response;
    }

    const location = response.headers.get("location");
    if (!location) {
      return response;
    }

    if (hop >= maxRedirects) {
      throw new SafeFetchError("Redirect hop limit exceeded");
    }

    currentUrl = new URL(location, currentUrl).href;
    await assertSafeRedirectTarget(currentUrl);

    if (response.status === 303) {
      currentInit = { ...currentInit, method: "GET", body: undefined };
    }
  }

  throw new SafeFetchError("Redirect hop limit exceeded");
}
