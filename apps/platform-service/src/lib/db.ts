import type { Prisma } from "@prisma/client";
import { PrismaClient } from "../generated/platform-client/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { baseLogger } from "@sabuji/shared";

const DEFAULT_DB = "postgresql://localhost:5432/sabuji_platform";
const connectionString = process.env.PLATFORM_DATABASE_URL ?? DEFAULT_DB;
if (!process.env.PLATFORM_DATABASE_URL && process.env.NODE_ENV === "production") {
  baseLogger.warn("PLATFORM_DATABASE_URL is not set; using default. Set PLATFORM_DATABASE_URL in production.");
}

const poolMax = Math.min(100, Math.max(1, parseInt(process.env.POOL_SIZE ?? "10", 10)));
const slowQueryMs = Math.max(0, parseInt(process.env.SLOW_QUERY_MS ?? "100", 10));

const adapter = new PrismaPg({
  connectionString,
  max: poolMax,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});

function buildPrismaClient(): PrismaClient {
  const log: Prisma.LogDefinition[] = [];
  if (process.env.NODE_ENV === "development") {
    log.push({ emit: "stdout", level: "query" });
  } else if (slowQueryMs > 0) {
    log.push({ emit: "event", level: "query" });
  }
  const client = new PrismaClient({ adapter, log });
  if (slowQueryMs > 0 && process.env.NODE_ENV !== "development") {
    client.$on("query", (e) => {
      if (e.duration >= slowQueryMs) {
        baseLogger.warn(
          {
            type: "slow_query",
            service: "platform",
            durationMs: e.duration,
            target: e.target,
            query: e.query.length > 2000 ? `${e.query.slice(0, 2000)}…` : e.query,
          },
          "slow_query"
        );
      }
    });
  }
  return client;
}

const globalForPrisma = global as unknown as { prisma: PrismaClient };

export const prisma = globalForPrisma.prisma ?? buildPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
