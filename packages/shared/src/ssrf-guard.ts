import { URL } from "url";
import dns from "dns";
import { promisify } from "util";

const dnsLookup = promisify(dns.lookup);

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
  "[::1]",
  "metadata.google.internal",
  "169.254.169.254",
  "metadata",
  "kubernetes.default",
  "kubernetes.default.svc",
]);

const PRIVATE_IP_RANGES = [
  /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,
  /^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/,
  /^192\.168\.\d{1,3}\.\d{1,3}$/,
  /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,
  /^169\.254\.\d{1,3}\.\d{1,3}$/,
  /^fc00:/i,
  /^fd00:/i,
  /^fe80:/i,
  /^::1$/,
  /^0\.0\.0\.0$/,
];

function isPrivateIp(ip: string): boolean {
  return PRIVATE_IP_RANGES.some((r) => r.test(ip));
}

export interface SsrfCheckResult {
  safe: boolean;
  reason?: string;
}

export async function checkSsrf(urlString: string): Promise<SsrfCheckResult> {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch {
    return { safe: false, reason: "Invalid URL" };
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    return { safe: false, reason: "Only HTTP(S) protocols allowed" };
  }

  const hostname = parsed.hostname.toLowerCase();

  if (BLOCKED_HOSTNAMES.has(hostname)) {
    return { safe: false, reason: "Blocked hostname" };
  }

  if (isPrivateIp(hostname)) {
    return { safe: false, reason: "Private IP address not allowed" };
  }

  try {
    const result = await dnsLookup(hostname);
    if (isPrivateIp(result.address)) {
      return { safe: false, reason: "Hostname resolves to private IP" };
    }
  } catch (err) {
    return { safe: false, reason: "DNS lookup failed" };
  }

  return { safe: true };
}

export async function assertSafeUrl(urlString: string): Promise<void> {
  const result = await checkSsrf(urlString);
  if (!result.safe) {
    throw new Error(`SSRF blocked: ${result.reason}`);
  }
}
