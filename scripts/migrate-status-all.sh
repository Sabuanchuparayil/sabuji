#!/usr/bin/env sh
# Print Prisma migration status for all backend services.
# Requires each service .env (or exported vars): AUTH_DATABASE_URL, PLATFORM_DATABASE_URL,
# CLIENTS_DATABASE_URL, SOCIAL_DATABASE_URL pointing at the DB you want to inspect.
# Note: `prisma migrate status` exits 1 if migrations are pending — that is expected.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
failed=0
run_status() {
  echo "=== $1 ==="
  if ! pnpm --filter "$1" run db:migrate:status; then
    failed=1
  fi
  echo ""
}
run_status auth-service
run_status platform-service
run_status clients-service
run_status social-service
exit "$failed"
