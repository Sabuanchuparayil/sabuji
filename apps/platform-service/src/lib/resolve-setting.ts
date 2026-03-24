import { prisma } from "./db";
import { decrypt } from "./encryption";

/**
 * Resolve a platform setting: DB (encrypted) → env var → null.
 * Used by platform-service modules that need configurable keys.
 */
export async function resolveSetting(key: string): Promise<string | null> {
  try {
    const row = await prisma.platformSetting.findUnique({ where: { key } });
    if (row) return decrypt(row.value);
  } catch { /* fall through to env */ }
  return process.env[key]?.trim() || null;
}
