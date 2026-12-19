import { parseEmailFromHeader } from "./transactional-email-from";

const RESEND_API_URL = "https://api.resend.com/emails";

export type ResendSendInput = {
  apiKey: string;
  to: string | string[];
  subject: string;
  html: string;
  from?: string;
  fromName?: string;
  replyTo?: string;
  headers?: Record<string, string>;
};

export type ResendSendResult = {
  ok: boolean;
  id?: string;
  error?: string;
  status?: number;
};

const fromHeader = (from: string, fromName?: string): string => {
  const parsed = parseEmailFromHeader(from);
  const name = fromName?.trim() || parsed.name;
  return name ? `${name} <${parsed.email}>` : parsed.email;
};

const errorMessage = (parsed: unknown, status: number): string => {
  if (parsed && typeof parsed === "object") {
    const rec = parsed as { message?: unknown; name?: unknown };
    if (typeof rec.message === "string" && rec.message.trim()) return rec.message;
    if (typeof rec.name === "string" && rec.name.trim()) return rec.name;
  }
  return `HTTP ${status}`;
};

/** Send a transactional email through Resend. */
export async function sendResendTransactional(input: ResendSendInput): Promise<ResendSendResult> {
  if (!input.apiKey?.trim()) {
    return { ok: false, error: "RESEND_API_KEY missing", status: 0 };
  }
  if (!input.from?.trim()) {
    return { ok: false, error: "from address missing", status: 0 };
  }
  const recipients = (Array.isArray(input.to) ? input.to : [input.to])
    .map((r) => r.trim())
    .filter(Boolean);
  if (recipients.length === 0) {
    return { ok: false, error: "no recipients", status: 0 };
  }

  const body: Record<string, unknown> = {
    from: fromHeader(input.from, input.fromName),
    to: recipients,
    subject: input.subject,
    html: input.html,
  };
  if (input.replyTo?.trim()) {
    body.reply_to = parseEmailFromHeader(input.replyTo.trim()).email;
  }
  if (input.headers && Object.keys(input.headers).length > 0) {
    body.headers = input.headers;
  }

  let res: Response;
  try {
    res = await fetch(RESEND_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.apiKey.trim()}`,
        "Content-Type": "application/json",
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
    /* empty body */
  }

  if (!res.ok) {
    return { ok: false, error: errorMessage(parsed, res.status), status: res.status };
  }

  const id =
    parsed && typeof parsed === "object" && typeof (parsed as { id?: unknown }).id === "string"
      ? (parsed as { id: string }).id
      : undefined;
  return { ok: true, id, status: res.status };
}

/** Probe a Resend API key. 401/403 means the key is rejected. */
export async function probeResendApiKey(
  apiKey: string,
  timeoutMs = 8000,
): Promise<{ ok: boolean; status: number; error?: string }> {
  if (!apiKey?.trim()) return { ok: false, status: 0, error: "missing key" };
  try {
    const r = await fetch("https://api.resend.com/domains", {
      headers: { Authorization: `Bearer ${apiKey.trim()}` },
      signal: AbortSignal.timeout(timeoutMs),
    });
    return { ok: r.status !== 401 && r.status !== 403, status: r.status };
  } catch (e) {
    return { ok: false, status: 0, error: e instanceof Error ? e.message : String(e) };
  }
}
