/**
 * Brevo transactional email transport (https://developers.brevo.com/reference/send-transac-email).
 *
 * Uses fetch + Brevo's REST API directly so services don't need an SDK dependency.
 * The transactional endpoint does NOT support attachments — callers that previously
 * attached HTML reports should inline the report into the body or fall back to a hosted link.
 *
 * Authentication: api-key: <BREVO_API_KEY> header.
 */

const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";

export interface BrevoSendInput {
  /** Brevo API key — usually fetched via resolveSetting("BREVO_API_KEY"). */
  apiKey: string;
  /** Single recipient or list. */
  to: string | string[];
  subject: string;
  /** HTML body. */
  html: string;
  /** "From" header. Must be a verified Brevo sender address. */
  from?: string;
  /** Display name for the sender. */
  fromName?: string;
  /** Reply-To override. */
  replyTo?: string;
  /** Custom headers passed straight through (e.g. List-Unsubscribe). */
  headers?: Record<string, string>;
}

export interface BrevoSendResult {
  ok: boolean;
  /** Brevo-assigned message id when the request succeeded. */
  id?: string;
  /** Human-readable error string when ok=false. */
  error?: string;
  /** HTTP status code from Brevo (0 if the request never reached Brevo). */
  status?: number;
}

interface BrevoSuccessResponse {
  messageId?: string;
}

interface BrevoErrorResponse {
  code?: string;
  message?: string;
}

/** Parse "Display Name <email>" format → { email, name } or plain email → { email }. */
function parseFromAddress(raw: string): { email: string; name?: string } {
  const match = raw.match(/^(.+?)\s*<([^>]+)>$/);
  if (match) return { name: match[1].trim().replace(/^["']|["']$/g, ""), email: match[2].trim() };
  return { email: raw.trim() };
}

function parseReplyTo(raw: string): { email: string; name?: string } {
  return parseFromAddress(raw);
}

function extractErrorMessage(parsed: BrevoErrorResponse | null, status: number): string {
  if (parsed?.message) return parsed.message;
  if (parsed?.code) return parsed.code;
  return `HTTP ${status}`;
}

/** Send a single transactional email through Brevo. */
export async function sendBrevoTransactional(input: BrevoSendInput): Promise<BrevoSendResult> {
  if (!input.apiKey?.trim()) {
    return { ok: false, error: "BREVO_API_KEY missing", status: 0 };
  }
  if (!input.from?.trim()) {
    return { ok: false, error: "from address missing", status: 0 };
  }
  const recipients = (Array.isArray(input.to) ? input.to : [input.to]).filter((r) => r?.trim());
  if (recipients.length === 0) {
    return { ok: false, error: "no recipients", status: 0 };
  }

  const sender = parseFromAddress(input.from);
  const resolvedName = input.fromName?.trim() || sender.name;
  const body: Record<string, unknown> = {
    sender: {
      email: sender.email,
      ...(resolvedName ? { name: resolvedName } : {}),
    },
    to: recipients.map((email) => ({ email: email.trim() })),
    subject: input.subject,
    htmlContent: input.html,
  };

  if (input.replyTo?.trim()) {
    const reply = parseReplyTo(input.replyTo.trim());
    body.replyTo = reply.name ? { email: reply.email, name: reply.name } : { email: reply.email };
  }
  if (input.headers && Object.keys(input.headers).length > 0) {
    body.headers = input.headers;
  }

  let res: Response;
  try {
    res = await fetch(BREVO_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "api-key": input.apiKey.trim(),
      },
      body: JSON.stringify(body),
    });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e), status: 0 };
  }

  let parsed: BrevoSuccessResponse | BrevoErrorResponse | null = null;
  try {
    parsed = (await res.json()) as BrevoSuccessResponse | BrevoErrorResponse;
  } catch {
    /* response body might be empty / non-JSON on errors */
  }

  if (!res.ok) {
    const errBody = parsed && "message" in parsed ? parsed : null;
    return { ok: false, error: extractErrorMessage(errBody, res.status), status: res.status };
  }

  const id = parsed && "messageId" in parsed ? parsed.messageId : undefined;
  return { ok: true, id, status: res.status };
}

/**
 * Probe a Brevo API key by sending a minimal invalid payload.
 * Returns ok=true when auth succeeds (non-401/403 — Brevo rejects with validation error).
 */
export async function probeBrevoApiKey(
  apiKey: string,
  timeoutMs = 8000
): Promise<{ ok: boolean; status: number; error?: string }> {
  if (!apiKey?.trim()) return { ok: false, status: 0, error: "missing key" };
  try {
    const r = await fetch(BREVO_API_URL, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "api-key": apiKey.trim(),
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
