import { parseEmailFromHeader } from "./transactional-email-from";

const DEFAULT_PLUNK_BASE = "https://api.useplunk.com";

export type PlunkSendInput = {
  apiKey: string;
  to: string | string[];
  subject: string;
  html: string;
  from?: string;
  fromName?: string;
  replyTo?: string;
  /** Admin `PLUNK_API_BASE_URL` or host only. */
  baseUrl?: string | null;
};

export type PlunkSendResult = {
  ok: boolean;
  id?: string;
  error?: string;
  status?: number;
};

/** Build `POST …/v1/send` from a stored base URL (host, `/v1`, or full send path). */
export function resolvePlunkSendUrl(baseUrl?: string | null): string {
  const raw = (baseUrl ?? "").trim() || DEFAULT_PLUNK_BASE;
  const noSlash = raw.replace(/\/+$/, "");
  if (/\/v1\/send$/i.test(noSlash)) return noSlash;
  if (/\/v1$/i.test(noSlash)) return `${noSlash}/send`;
  return `${noSlash}/v1/send`;
}

function extractPlunkError(parsed: unknown, status: number): string {
  if (parsed && typeof parsed === "object") {
    const rec = parsed as { error?: unknown; message?: unknown };
    if (rec.error && typeof rec.error === "object") {
      const err = rec.error as { message?: unknown; code?: unknown };
      if (typeof err.message === "string" && err.message.trim()) return err.message;
      if (typeof err.code === "string" && err.code.trim()) return err.code;
    }
    if (typeof rec.error === "string" && rec.error.trim()) return rec.error;
    if (typeof rec.message === "string" && rec.message.trim()) return rec.message;
  }
  return `HTTP ${status}`;
}

function isUnverifiedSenderError(error: string): boolean {
  return /not verified|unverified domain|sender.*not.*verified/i.test(error);
}

async function postPlunk(sendUrl: string, apiKey: string, body: Record<string, unknown>): Promise<PlunkSendResult> {
  let res: Response;
  try {
    res = await fetch(sendUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${apiKey.trim()}`,
      },
      body: JSON.stringify(body),
    });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e), status: 0 };
  }

  let parsed: unknown = null;
  try {
    parsed = await res.json();
  } catch {
    /* empty / non-JSON */
  }

  if (!res.ok) {
    return { ok: false, error: extractPlunkError(parsed, res.status), status: res.status };
  }

  const rec = parsed && typeof parsed === "object" ? (parsed as { success?: unknown; emails?: unknown }) : null;
  if (rec && rec.success === false) {
    return { ok: false, error: extractPlunkError(parsed, res.status), status: res.status };
  }

  const id =
    rec && Array.isArray(rec.emails) && rec.emails[0] && typeof rec.emails[0] === "object"
      ? String((rec.emails[0] as { messageId?: string }).messageId ?? "")
      : undefined;
  return { ok: true, id: id || undefined, status: res.status };
}

/** Send a transactional email through Plunk (useplunk.com / self-hosted). */
export async function sendPlunkTransactional(input: PlunkSendInput): Promise<PlunkSendResult> {
  if (!input.apiKey?.trim()) {
    return { ok: false, error: "PLUNK_API_KEY missing", status: 0 };
  }
  const recipients = (Array.isArray(input.to) ? input.to : [input.to]).map((r) => r.trim()).filter(Boolean);
  if (recipients.length === 0) {
    return { ok: false, error: "no recipients", status: 0 };
  }

  const sender = input.from?.trim() ? parseEmailFromHeader(input.from) : null;
  const resolvedName = input.fromName?.trim() || sender?.name;
  const toField = recipients.length === 1 ? recipients[0] : recipients;
  const sendUrl = resolvePlunkSendUrl(input.baseUrl);

  const baseBody: Record<string, unknown> = {
    to: toField,
    subject: input.subject,
    body: input.html,
    // Transactional only — Plunk treats `subscribed: true` as marketing opt-in.
    subscribed: false,
  };
  if (input.replyTo?.trim()) {
    const reply = parseEmailFromHeader(input.replyTo.trim());
    baseBody.reply = reply.email;
    baseBody.replyTo = reply.name ? { email: reply.email, name: reply.name } : reply.email;
  }

  const branded: Record<string, unknown> = {
    ...baseBody,
    ...(sender?.email ? { from: sender.email } : {}),
    ...(resolvedName ? { name: resolvedName } : {}),
  };

  const first = await postPlunk(sendUrl, input.apiKey, branded);
  if (first.ok) return first;

  if (sender?.email && first.error && isUnverifiedSenderError(first.error)) {
    console.warn("[plunk] Custom From rejected (unverified domain); retrying with Plunk default sender");
    return postPlunk(sendUrl, input.apiKey, baseBody);
  }
  return first;
}

/** Probe a Plunk secret key (non-401/403 counts as authenticated). */
export async function probePlunkApiKey(
  apiKey: string,
  baseUrl?: string | null,
  timeoutMs = 8000
): Promise<{ ok: boolean; status: number; error?: string }> {
  if (!apiKey?.trim()) return { ok: false, status: 0, error: "missing key" };
  try {
    const r = await fetch(resolvePlunkSendUrl(baseUrl), {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey.trim()}`,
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
