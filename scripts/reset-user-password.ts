/**
 * Reset a user's password in the auth database.
 *
 * Run via Railway:
 *   railway run -s auth-service -- npx tsx scripts/reset-user-password.ts mail@jsabu.com 'Test@1234'
 *
 * Or locally:
 *   AUTH_DATABASE_URL="postgresql://..." npx tsx scripts/reset-user-password.ts mail@jsabu.com 'Test@1234'
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../apps/auth-service/src/generated/auth-client/client";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString = process.env.AUTH_DATABASE_URL;
if (!connectionString) {
  console.error("AUTH_DATABASE_URL is required. Set it in .env or pass as env var.");
  process.exit(1);
}
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  const email = process.argv[2];
  const newPassword = process.argv[3];

  if (!email || !newPassword) {
    console.error("Usage: npx tsx scripts/reset-user-password.ts <email> <new-password>");
    process.exit(1);
  }

  const user = await prisma.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: { id: true, email: true, name: true },
  });

  if (!user) {
    console.error(`User not found: ${email}`);
    process.exit(1);
  }

  const hashed = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({
    where: { id: user.id },
    data: { password: hashed },
  });

  console.log(`Password reset for ${user.email} (${user.name}).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
