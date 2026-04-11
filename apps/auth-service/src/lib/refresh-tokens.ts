import crypto from "crypto";
import { prisma } from "./db";

const REFRESH_TOKEN_EXPIRY_DAYS = parseInt(process.env.REFRESH_TOKEN_EXPIRY_DAYS ?? "30", 10);

export function generateRefreshToken(): string {
  return crypto.randomBytes(48).toString("base64url");
}

export function generateTokenFamily(): string {
  return crypto.randomBytes(16).toString("hex");
}

export async function createRefreshToken(userId: string, family?: string): Promise<{ token: string; family: string; expiresAt: Date }> {
  const token = generateRefreshToken();
  const tokenFamily = family ?? generateTokenFamily();
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_EXPIRY_DAYS);

  await prisma.refreshToken.create({
    data: { userId, token, family: tokenFamily, expiresAt },
  });

  return { token, family: tokenFamily, expiresAt };
}

/**
 * Rotate: validates the old refresh token, revokes it, and issues a new one.
 * If the token was already revoked (replay attack), the entire family is revoked.
 */
export async function rotateRefreshToken(oldToken: string): Promise<{
  userId: string;
  token: string;
  family: string;
  expiresAt: Date;
} | null> {
  const record = await prisma.refreshToken.findUnique({ where: { token: oldToken } });
  if (!record) return null;

  if (record.revokedAt) {
    // Potential replay attack — revoke the entire family
    await prisma.refreshToken.updateMany({
      where: { family: record.family, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return null;
  }

  if (record.expiresAt < new Date()) {
    await prisma.refreshToken.update({ where: { id: record.id }, data: { revokedAt: new Date() } });
    return null;
  }

  // Revoke the old token
  await prisma.refreshToken.update({ where: { id: record.id }, data: { revokedAt: new Date() } });

  // Issue new token in the same family
  const result = await createRefreshToken(record.userId, record.family);
  return { userId: record.userId, ...result };
}

export async function revokeAllUserTokens(userId: string): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeTokenFamily(family: string): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: { family, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function cleanupExpiredTokens(): Promise<number> {
  const result = await prisma.refreshToken.deleteMany({
    where: { expiresAt: { lt: new Date() } },
  });
  return result.count;
}
