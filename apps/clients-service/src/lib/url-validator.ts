import { URL } from "url";
import dns from "dns/promises";

const BLOCKED_HOSTNAMES = new Set([
  "localhost", "127.0.0.1", "[::1]", "0.0.0.0",
  "metadata.google.internal", "metadata.google",
  "metadata.google.internal.",
]);

const PRIVATE_IP_PATTERNS = [
  /^10\./,                        // 10.0.0.0/8
  /^172\.(1[6-9]|2\d|3[01])\./,   // 172.16.0.0/12
  /^192\.168\./,                   // 192.168.0.0/16
  /^169\.254\./,                   // link-local / cloud metadata
  /^127\./,                        // loopback
  /^0\./,                          // "this" network
  /^fc00:/i,                       // IPv6 ULA
  /^fe80:/i,                       // IPv6 link-local
  /^::1$/,                         // IPv6 loopback
  /^::$/,                          // unspecified
];

function isPrivateIp(ip: string): boolean {
  return PRIVATE_IP_PATTERNS.some((p) => p.test(ip));
}

export function validateExternalUrl(raw: string): { valid: boolean; url?: URL; error?: string } {
  try {
    const url = new URL(raw);
    if (!["http:", "https:"].includes(url.protocol)) {
      return { valid: false, error: "Only HTTP(S) URLs are allowed" };
    }
    const hostname = url.hostname.toLowerCase();
    if (BLOCKED_HOSTNAMES.has(hostname)) {
      return { valid: false, error: "Internal addresses are not allowed" };
    }
    if (isPrivateIp(hostname)) {
      return { valid: false, error: "Private network addresses are not allowed" };
    }
    return { valid: true, url };
  } catch {
    return { valid: false, error: "Invalid URL format" };
  }
}

/**
 * Enhanced validation that also resolves DNS to ensure the hostname does not
 * point to private/internal IPs (prevents DNS rebinding SSRF).
 */
export async function validateExternalUrlWithDns(raw: string): Promise<{ valid: boolean; url?: URL; error?: string }> {
  const result = validateExternalUrl(raw);
  if (!result.valid || !result.url) return result;

  const hostname = result.url.hostname.toLowerCase();
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) || hostname.startsWith("[")) {
    return result;
  }

  try {
    const addresses = await dns.resolve4(hostname).catch(() => [] as string[]);
    const addresses6 = await dns.resolve6(hostname).catch(() => [] as string[]);
    const all = [...addresses, ...addresses6];

    if (all.length === 0) {
      return { valid: false, error: "Could not resolve hostname" };
    }

    for (const ip of all) {
      if (isPrivateIp(ip) || BLOCKED_HOSTNAMES.has(ip)) {
        return { valid: false, error: "Hostname resolves to a private or internal address" };
      }
    }
  } catch {
    return { valid: false, error: "DNS resolution failed" };
  }

  return result;
}
