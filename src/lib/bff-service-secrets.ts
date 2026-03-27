/**
 * Normalize env secrets for BFF → microservice calls.
 * Hosts often persist trailing newlines (e.g. Railway/dashboard paste), which breaks
 * x-internal-token equality and JWT verification when upstream trims or compares raw bytes.
 */
export function bffJwtSecret(): string | undefined {
  const v = process.env.JWT_SECRET?.trim();
  return v || undefined;
}

export function bffInternalServiceToken(): string | undefined {
  const v = process.env.INTERNAL_SERVICE_TOKEN?.trim();
  return v || undefined;
}
