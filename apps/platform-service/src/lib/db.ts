import { PrismaClient } from "../generated/platform-client/client";
import { PrismaPg } from "@prisma/adapter-pg";

const DEFAULT_DB = "postgresql://localhost:5432/sabuji_platform";
const connectionString = process.env.PLATFORM_DATABASE_URL ?? DEFAULT_DB;
if (!process.env.PLATFORM_DATABASE_URL && process.env.NODE_ENV === "production") {
  console.warn("PLATFORM_DATABASE_URL is not set; using default. Set PLATFORM_DATABASE_URL in production.");
}
const adapter = new PrismaPg({ connectionString });

const globalForPrisma = global as unknown as { prisma: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["query"] : [],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
