const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

function isProduction() {
  return process.env.NODE_ENV === "production";
}

const SUPER_ADMIN_EMAIL = "mail@jsabu.com";
const SUPER_ADMIN_PASSWORD = "Admin@1234";
const SUPER_ADMIN_NAME = "Super Admin";

async function main() {
  const count = await prisma.user.count();
  if (count === 0) {
    const email = process.env.SEED_ADMIN_EMAIL;
    const password = process.env.SEED_ADMIN_PASSWORD;
    const name = process.env.SEED_ADMIN_NAME || "Platform Admin";
    if (isProduction() && (!email || !password)) {
      throw new Error("SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD are required in production when no users exist");
    }
    const useEmail = email || SUPER_ADMIN_EMAIL;
    const usePassword = password || SUPER_ADMIN_PASSWORD;
    const hashedPassword = await bcrypt.hash(usePassword, 10);
    await prisma.user.create({
      data: {
        email: useEmail,
        password: hashedPassword,
        name: name || SUPER_ADMIN_NAME,
        agencyId: null,
        agencyRole: "PLATFORM_ADMIN",
      },
    });
    console.log("Created platform admin:", useEmail);
  }

  const superAdmin = await prisma.user.findUnique({ where: { email: SUPER_ADMIN_EMAIL } });
  const hashedSuper = await bcrypt.hash(SUPER_ADMIN_PASSWORD, 10);
  if (!superAdmin) {
    await prisma.user.create({
      data: {
        email: SUPER_ADMIN_EMAIL,
        password: hashedSuper,
        name: SUPER_ADMIN_NAME,
        agencyId: null,
        agencyRole: "PLATFORM_ADMIN",
      },
    });
    console.log("Created super admin:", SUPER_ADMIN_EMAIL);
  } else {
    await prisma.user.update({
      where: { email: SUPER_ADMIN_EMAIL },
      data: { password: hashedSuper, agencyId: null, agencyRole: "PLATFORM_ADMIN" },
    });
    console.log("Updated super admin:", SUPER_ADMIN_EMAIL);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
