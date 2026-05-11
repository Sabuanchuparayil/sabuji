/**
 * Load .env before Prisma (used by tsx scripts). Monorepo root first, then apps/clients-service.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";

const here = path.dirname(fileURLToPath(import.meta.url));
const serviceRoot = path.resolve(here, "..");
const repoRoot = path.resolve(here, "../../..");
config({ path: path.join(repoRoot, ".env") });
config({ path: path.join(serviceRoot, ".env") });
