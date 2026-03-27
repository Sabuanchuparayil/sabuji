#!/usr/bin/env node
/**
 * Validates production-oriented URL env vars when NODE_ENV=production.
 * Run with the same env as your deploy (e.g. export from Railway or source a file).
 *
 *   NODE_ENV=production node scripts/verify-deployment-urls.mjs
 */

const isProd = process.env.NODE_ENV === "production";

if (isProd && !process.env.NEXTAUTH_URL?.trim()) {
  console.error("[NEXTAUTH_URL] FAIL: required in production");
  process.exit(1);
}

const serviceKeys = [
  "AUTH_SERVICE_URL",
  "PLATFORM_SERVICE_URL",
  "CLIENTS_SERVICE_URL",
  "SOCIAL_SERVICE_URL",
  "INTELLIGENCE_SERVICE_URL",
  "MARKETPLACE_SERVICE_URL",
];

function checkUrl(name, raw, { allowLocalhost }) {
  const v = (raw ?? "").trim();
  if (!v) {
    return { name, ok: false, message: "missing or empty" };
  }
  let u;
  try {
    u = new URL(v);
  } catch {
    return { name, ok: false, message: "not a valid absolute URL" };
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") {
    return { name, ok: false, message: `unsupported protocol ${u.protocol}` };
  }
  if (isProd && u.protocol !== "https:") {
    return { name, ok: false, message: "production should use https:" };
  }
  if (isProd && !allowLocalhost && (u.hostname === "localhost" || u.hostname === "127.0.0.1")) {
    return { name, ok: false, message: "localhost not allowed in production for this variable" };
  }
  if (u.pathname && u.pathname !== "/") {
    return {
      name,
      ok: true,
      message: `warning: path "${u.pathname}" will be ignored by BFF (use origin only)`,
      warn: true,
    };
  }
  return { name, ok: true, message: "ok" };
}

const results = [];

const nextauth = checkUrl("NEXTAUTH_URL", process.env.NEXTAUTH_URL, {
  allowLocalhost: !isProd,
});
results.push(nextauth);

for (const key of serviceKeys) {
  const val = process.env[key];
  if (!val?.trim()) {
    results.push({ name: key, ok: true, message: "unset (optional)", skip: true });
    continue;
  }
  results.push(
    checkUrl(key, val, {
      allowLocalhost: !isProd,
    }),
  );
}

let exit = 0;
for (const r of results) {
  if (r.skip) continue;
  const label = `[${r.name}]`;
  if (!r.ok) {
    console.error(`${label} FAIL: ${r.message}`);
    exit = 1;
  } else if (r.warn) {
    console.warn(`${label} WARN: ${r.message}`);
  } else {
    console.log(`${label} ${r.message}`);
  }
}

if (!isProd) {
  console.log("\nNote: NODE_ENV is not production; set NODE_ENV=production for strict HTTPS/localhost checks.");
}

process.exit(exit);
