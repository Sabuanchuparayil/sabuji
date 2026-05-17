/** Normalize publish failures into operator-friendly categories (log / alerts / dashboards). */

export type PublishErrorCode =
  | "RATE_LIMIT"
  | "AUTH"
  | "BAD_REQUEST"
  | "TRANSIENT"
  | "UNKNOWN";

const PREFIX_RE = /^\[(RATE_LIMIT|AUTH|BAD_REQUEST|TRANSIENT|UNKNOWN)\]\s*/;

export function stripPublishErrorPrefix(message: string): string {
  return message.replace(PREFIX_RE, "").trimStart();
}

/** Classify a raw platform / network message for tagging; strip any existing `[CODE]` prefix first. */
export function classifyPublishError(raw: string): PublishErrorCode {
  const msg = stripPublishErrorPrefix(raw);
  const m = msg.toLowerCase();

  if (/\b429\b|rate.limit|too many requests|throttl|usage cap/i.test(msg)) return "RATE_LIMIT";
  if (
    /\b403\b|\b401\b/.test(msg) ||
    /oauth.?exception|\binvalid.?oauth|\binvalid.?token|expired.?token|token.?revoked|revoked.?access|(access|grant).?\s*denied|session.?has.?expired|\bpermissions?\s*(denied|error)|EAA/i.test(
      msg,
    )
  ) {
    return "AUTH";
  }
  if (/\bbad\s+request\b|invalid\s+(image|video|url|caption)|unsupported\s+(format|encoding)|unsupported\s+image/i.test(m))
    return "BAD_REQUEST";
  if (/\(#[1-9][0-9]{4,}\)/.test(msg) && /instagram|facebook|meta|linkedin|tiktok/i.test(msg)) return "BAD_REQUEST";
  if (/\b5\d\d\b|timeout|timed out|EAI_AGAIN|ECONNRESET|ECONNREFUSED|socket hang up|EPIPE|ENOTFOUND|ETIMEDOUT|temporarily unavailable|service\s+unavailable/i.test(m)) {
    return "TRANSIENT";
  }
  return "UNKNOWN";
}

export function formatTaggedPublishError(code: PublishErrorCode, raw: string): string {
  const body = stripPublishErrorPrefix(raw).trim();
  return `[${code}] ${body}`;
}
