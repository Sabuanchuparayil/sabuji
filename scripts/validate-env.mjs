#!/usr/bin/env node
/**
 * Deploy-time env preflight. Runs the same checks services run on boot
 * (packages/shared/src/production-config.ts), but before traffic is switched.
 *
 *   node scripts/validate-env.mjs bff            # one scope
 *   node scripts/validate-env.mjs all            # every scope (shared env file)
 *   railway run node scripts/validate-env.mjs social
 *
 * Exits 1 when any required variable is missing or malformed.
 */
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { validateProductionConfig, SERVICE_SCOPES } = require("@sabuji/shared");

const arg = process.argv[2];
if (!arg) {
  console.error(`Usage: validate-env.mjs <${SERVICE_SCOPES.join("|")}|all>`);
  process.exit(2);
}

const scopes = arg === "all" ? SERVICE_SCOPES : [arg];
const unknown = scopes.filter((s) => !SERVICE_SCOPES.includes(s));
if (unknown.length) {
  console.error(`Unknown scope: ${unknown.join(", ")}. Expected one of ${SERVICE_SCOPES.join(", ")}, all`);
  process.exit(2);
}

// Validate as production regardless of the shell's NODE_ENV.
process.env.NODE_ENV = "production";

let failed = false;
for (const scope of scopes) {
  const r = validateProductionConfig(scope);
  console.log(`\n[${scope}] ${r.ok ? "OK" : "FAILED"}`);
  for (const name of r.errors) console.log(`  missing  ${name}`);
  for (const msg of r.invalid) console.log(`  invalid  ${msg}`);
  for (const msg of r.warnings) console.log(`  warning  ${msg}`);
  if (!r.ok) failed = true;
}

if (failed) {
  console.error("\nEnvironment validation failed. See docs/RAILWAY_VARIABLES_CHECKLIST.md.");
  process.exit(1);
}
console.log("\nEnvironment validation passed.");
