/**
 * Plunk transactional email transport (https://docs.useplunk.com/api-reference/transactional/send).
 *
 * Replaces the previous Resend integration. Uses fetch + Plunk's REST API directly so
 * services don't have to take a heavy SDK dependency. The Plunk transactional endpoint
 * does NOT support attachments — callers that previously attached HTML reports should
 * inline the report into the body or fall back to a hosted link.
 *
 * Authentication: Bearer <PLUNK_API_KEY> — must be a "secret" Plunk API key (sk_…).
 *
 * Two Plunk hosts exist:
 *   - https://api.useplunk.com       (legacy v1 — older accounts)
 *   - https://next-api.useplunk.com  (new platform — newer accounts; richer error shape)
 * The host is resolved via resolveBaseUrl(): explicit input → PLUNK_API_BASE_URL env →
 * legacy default. Both hosts expose POST /v1/send; only the response envelopes differ.
 */

export const DEFAULT_PLUNK_BASE_URL = "https://api.useplunk.com";
export const NEXT_PLUNK_BASE_URL = "https://next-api.useplunk.com";

function resolveBaseUrl(explicit?: string): string {
  const raw = (explicit || process.env.PLUNK_API_BASE_URL || DEFAULT_PLUNK_BASE_URL).trim();
  return raw.replace(/\/+$/, "");
}

export interface PlunkSendInput {
  /** Plunk secret API key (sk_…) — usually fetched via resolveSetting("PLUNK_API_KEY"). */
  apiKey: string;
  /** Single recipient or list. Plunk accepts either form. */
  to: string | string[];
  subject: string;
  /** HTML body (Plunk has no separate text field — pass plain text wrapped in HTML). */
  html: string;
  /** "From" header. Must be a verified Plunk sender address. */
  from?: string;
  /** Display name appended to the From header by Plunk. */
  fromName?: string;
  /** Reply-To override. */
  replyTo?: string;
  /** Custom headers passed straight through (e.g. List-Unsubscribe). */
  headers?: Record<string, string>;
  /** Optional Plunk API base URL override (e.g. https://next-api.useplunk.com). */
  baseUrl?: string;
}

export interface PlunkSendResult {
  ok: boolean;
  /** Plunk-assigned message id when the request succeeded. */
  id?: string;
  /** Human-readable error string when ok=false. */
  error?: string;
  /** HTTP status code from Plunk (0 if the request never reached Plunk). */
  status?: number;
}

interface PlunkLegacySuccess {
  success: true;
  emails?: Array<{ email?: string; id?: string }>;
  timestamp?: string;
}
interface PlunkLegacyError {
  success: false;
  message?: string;
  code?: string | number;
}
interface PlunkNextError {
  success: false;
  error?: {
    code?: string;
    message?: string;
    statusCode?: number;
    requestId?: string;
    errors?: Array<{ field?: string; message?: string; code?: string }>;
  };
  timestamp?: string;
}
type PlunkResponseBody =
  | PlunkLegacySuccess
  | PlunkLegacyError
  | PlunkNextError
  | Record<string, unknown>;

function extractErrorMessage(parsed: PlunkResponseBody | null, status: number): string {
  if (parsed && typeof parsed === "object") {
    if ("error" in parsed && parsed.error && typeof parsed.error === "object") {
      const e = parsed.error as PlunkNextError["error"];
      const baseMsg = e?.message || e?.code;
      const detail = Array.isArray(e?.errors) && e!.errors!.length > 0
        ? `: ${e!.errors!
            .map((x) => `${x.field || "?"} ${x.message || x.code || ""}`.trim())
            .join("; ")}`
        : "";
      if (baseMsg) return `${baseMsg}${detail}`;
    }
    if ("message" in parsed && typeof (parsed as PlunkLegacyError).message === "string") {
      return (parsed as PlunkLegacyError).message!;
    }
  }
  return `HTTP ${status}`;
}

/** Send a single transactional email through Plunk. */
/** Parse "Display Name <email>" format → { email, name } or plain email → { email }. */
function parseFromAddress(raw: string): { email: string; name?: string } {
  const match = raw.match(/^(.+?)\s*<([^>]+)>$/);
  if (match) return { name: match[1].trim().replace(/^["']|["']$/g, ""), email: match[2].trim() };
  return { email: raw.trim() };
}

export async function sendPlunkTransactional(input: PlunkSendInput): Promise<PlunkSendResult> {
  if (!input.apiKey?.trim()) {
    return { ok: false, error: "PLUNK_API_KEY missing", status: 0 };
  }
  if (!input.from?.trim()) {
    return { ok: false, error: "from address missing", status: 0 };
  }
  const recipients = Array.isArray(input.to) ? input.to.filter((r) => r?.trim()) : [input.to];
  if (recipients.length === 0) {
    return { ok: false, error: "no recipients", status: 0 };
  }

  const sender = parseFromAddress(input.from);
  const body: Record<string, unknown> = {
    to: recipients.length === 1 ? recipients[0] : recipients,
    subject: input.subject,
    body: input.html,
    subscribed: false, // transactional — never adds the recipient to a contact list
    from: sender.email,
  };
  const resolvedName = input.fromName?.trim() || sender.name;
  if (resolvedName) body.name = resolvedName;
  if (input.replyTo?.trim()) body.reply = input.replyTo.trim();
  if (input.headers && Object.keys(input.headers).length > 0) body.headers = input.headers;

  const endpoint = `${resolveBaseUrl(input.baseUrl)}/v1/send`;
  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${input.apiKey.trim()}`,
      },
      body: JSON.stringify(body),
    });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e), status: 0 };
  }

  let parsed: PlunkResponseBody | null = null;
  try {
    parsed = (await res.json()) as PlunkResponseBody;
  } catch {
    /* response body might be empty / non-JSON on errors — fall through */
  }

  if (!res.ok) {
    return { ok: false, error: extractErrorMessage(parsed, res.status), status: res.status };
  }

  const id =
    parsed && typeof parsed === "object" && "emails" in parsed && Array.isArray((parsed as PlunkLegacySuccess).emails)
      ? (parsed as PlunkLegacySuccess).emails?.[0]?.id
      : undefined;
  return { ok: true, id, status: res.status };
}

/**
 * Probe a Plunk secret key against a given base URL using POST /v1/send with an
 * empty body. Returns:
 *   - { ok: true }                  when auth succeeds (non-401/403 response — Plunk
 *                                   rejects the empty body with a validation error)
 *   - { ok: false, status }         when Plunk explicitly rejects the credentials
 *   - { ok: false, status: 0, … }   when the request never reached Plunk
 */
export async function probePlunkBaseUrl(
  apiKey: string,
  baseUrl: string,
  timeoutMs = 8000
): Promise<{ ok: boolean; status: number; error?: string }> {
  if (!apiKey?.trim()) return { ok: false, status: 0, error: "missing key" };
  const endpoint = `${resolveBaseUrl(baseUrl)}/v1/send`;
  try {
    const r = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey.trim()}`,
        "Content-Type": "application/json",
      },
      body: "{}",
      signal: AbortSignal.timeout(timeoutMs),
    });
    return { ok: r.status !== 401 && r.status !== 403, status: r.status };
  } catch (e) {
    return {
      ok: false,
      status: 0,
      error: e instanceof Error ? e.message : String(e),
    };
  }
}
