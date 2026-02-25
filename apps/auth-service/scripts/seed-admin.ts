/**
 * Seed the first platform admin user when auth.User table is empty.
 * Run: AUTH_DATABASE_URL="postgresql://..." npx tsx scripts/seed-admin.ts
 *
 * Or with defaults: npx tsx scripts/seed-admin.ts
 * (uses AUTH_DATABASE_URL from .env)
 */
import "dotenv/config";
import { PrismaClient } from "../src/generated/auth-client/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";

const EMAIL = process.env.SEED_EMAIL || "admin@sabuji.com";
const PASSWORD = process.env.SEED_PASSWORD || "Admin@1234";
const NAME = process.env.SEED_NAME || "Platform Admin";

async function main() {
  const connectionString = process.env.AUTH_DATABASE_URL ?? "";
  const adapter = new PrismaPg({ connectionString });
  const prisma = new PrismaClient({ adapter });
  const count = await prisma.user.count();
  if (count > 0) {
    console.log(`Users already exist (${count}). Use /auth/signup or login with existing credentials.`);
    process.exit(0);
    return;
  }
  const hashed = await bcrypt.hash(PASSWORD, 10);
  const user = await prisma.user.create({
    data: {
      name: NAME,
      email: EMAIL.trim().toLowerCase(),
      password: hashed,
      agencyId: null,
      agencyRole: "PLATFORM_ADMIN",
    },
  });
  console.log(`Created platform admin: ${user.email}`);
  console.log(`Login at /auth/login with: ${EMAIL} / ${PASSWORD}`);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
