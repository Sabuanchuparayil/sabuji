import { prisma } from "./db";

export async function denyToken(jti: string, userId: string | null, expiresAt: Date, reason?: string): Promise<void> {
  await prisma.tokenDenylist.upsert({
    where: { jti },
    update: {},
    create: { jti, userId, expiresAt, reason },
  });
}

export async function isTokenDenied(jti: string): Promise<boolean> {
  const record = await prisma.tokenDenylist.findUnique({ where: { jti } });
  return !!record;
}

export async function cleanupExpiredDenylistEntries(): Promise<number> {
  const result = await prisma.tokenDenylist.deleteMany({
    where: { expiresAt: { lt: new Date() } },
  });
  return result.count;
}
