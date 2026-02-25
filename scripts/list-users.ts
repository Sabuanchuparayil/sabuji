/**
 * List users in the auth database (email, name, role).
 * Passwords are hashed and cannot be retrieved.
 *
 * Run from auth-service directory:
 *   cd apps/auth-service && AUTH_DATABASE_URL="postgresql://..." npx tsx ../../scripts/list-users.ts
 * Or via Railway:
 *   railway run -s auth-service -- npx tsx ../../scripts/list-users.ts
 */
import "dotenv/config";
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
  const users = await prisma.user.findMany({
    select: {
      id: true,
      email: true,
      name: true,
      agencyId: true,
      agencyRole: true,
      createdAt: true,
    },
    orderBy: { createdAt: "asc" },
  });

  console.log(`\nUsers (${users.length} total):\n`);
  console.log("Email                    | Name              | Role              | Created");
  console.log("-".repeat(90));

  for (const u of users) {
    const email = (u.email ?? "").padEnd(24);
    const name = (u.name ?? "").slice(0, 18).padEnd(18);
    const role = (u.agencyRole ?? "").padEnd(18);
    const date = u.createdAt.toISOString().slice(0, 10);
    console.log(`${email} | ${name} | ${role} | ${date}`);
  }

  console.log("\nNote: Passwords are hashed (bcrypt). Use forgot-password flow to reset.\n");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
