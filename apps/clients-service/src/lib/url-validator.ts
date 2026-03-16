import { URL } from "url";

const BLOCKED_HOSTNAMES = new Set([
  "localhost", "127.0.0.1", "[::1]", "0.0.0.0",
  "metadata.google.internal", "metadata.google",
]);

const PRIVATE_IP_PATTERNS = [
  /^10\./,                        // 10.0.0.0/8
  /^172\.(1[6-9]|2\d|3[01])\./,   // 172.16.0.0/12
  /^192\.168\./,                   // 192.168.0.0/16
  /^169\.254\./,                   // link-local
  /^fc00:/i,                       // IPv6 ULA
  /^fe80:/i,                       // IPv6 link-local
];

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
    if (PRIVATE_IP_PATTERNS.some((p) => p.test(hostname))) {
      return { valid: false, error: "Private network addresses are not allowed" };
    }
    return { valid: true, url };
  } catch {
    return { valid: false, error: "Invalid URL format" };
  }
}
