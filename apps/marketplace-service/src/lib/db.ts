import { PrismaClient } from "../generated/marketplace-client/client";
import { PrismaPg } from "@prisma/adapter-pg";

const DEFAULT_DB = "postgresql://localhost:5432/sabuji_marketplace";
const connectionString = process.env.MARKETPLACE_DATABASE_URL ?? DEFAULT_DB;
if (!process.env.MARKETPLACE_DATABASE_URL && process.env.NODE_ENV === "production") {
  console.warn("MARKETPLACE_DATABASE_URL is not set; using default. Set MARKETPLACE_DATABASE_URL in production.");
}
const adapter = new PrismaPg({ connectionString });

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["query"] : [],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
