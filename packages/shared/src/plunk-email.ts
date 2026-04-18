/**
 * Plunk transactional email transport (https://docs.useplunk.com/api-reference/transactional/send).
 *
 * Replaces the previous Resend integration. Uses fetch + Plunk's REST API directly so
 * services don't have to take a heavy SDK dependency. The Plunk transactional endpoint
 * does NOT support attachments — callers that previously attached HTML reports should
 * inline the report into the body or fall back to a hosted link.
 *
 * Authentication: Bearer <PLUNK_API_KEY> — must be a "secret" Plunk API key (sk_…).
 */

const PLUNK_TRANSACTIONAL_ENDPOINT = "https://api.useplunk.com/v1/send";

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

interface PlunkSuccess {
  success: true;
  emails?: Array<{ email?: string; id?: string }>;
  timestamp?: string;
}
interface PlunkError {
  success: false;
  message?: string;
  code?: string | number;
}
type PlunkResponseBody = PlunkSuccess | PlunkError | Record<string, unknown>;

/** Send a single transactional email through Plunk. */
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

  const body: Record<string, unknown> = {
    to: recipients.length === 1 ? recipients[0] : recipients,
    subject: input.subject,
    body: input.html,
    subscribed: false, // transactional — never adds the recipient to a contact list
    from: input.from,
  };
  if (input.fromName?.trim()) body.name = input.fromName.trim();
  if (input.replyTo?.trim()) body.reply = input.replyTo.trim();
  if (input.headers && Object.keys(input.headers).length > 0) body.headers = input.headers;

  let res: Response;
  try {
    res = await fetch(PLUNK_TRANSACTIONAL_ENDPOINT, {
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
    const err =
      (parsed && typeof parsed === "object" && "message" in parsed && typeof parsed.message === "string"
        ? parsed.message
        : null) || `HTTP ${res.status}`;
    return { ok: false, error: err, status: res.status };
  }

  const id =
    parsed && typeof parsed === "object" && "emails" in parsed && Array.isArray((parsed as PlunkSuccess).emails)
      ? (parsed as PlunkSuccess).emails?.[0]?.id
      : undefined;
  return { ok: true, id, status: res.status };
}
