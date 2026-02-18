#!/usr/bin/env bash
# Set required environment variables for all Sabuji services via Railway CLI.
#
# Prerequisites:
#   1. railway login
#   2. railway link   (from repo root, link to your sabuji project)
#   3. Create services in Railway: bff, auth-service, platform-service, clients-service, social-service
#   4. First deploy to get service URLs (add NEXTAUTH_SECRET, JWT_SECRET in dashboard for build)
#
# Usage (production - requires real URLs from Railway dashboard):
#   cd /path/to/Sabuji
#   railway link
#   BFF_URL=https://xxx.up.railway.app AUTH_URL=... PLATFORM_URL=... CLIENTS_URL=... SOCIAL_URL=... ./scripts/railway-set-variables.sh
#
# First deploy only (minimal for build):
#   railway variable set -s bff NEXTAUTH_SECRET=$(openssl rand -hex 32) JWT_SECRET=$(openssl rand -hex 32)
#
# Optional: pass BFF_URL (your BFF public URL) and service URLs if you have them after first deploy:
#   BFF_URL=https://your-app.up.railway.app \
#   AUTH_URL=https://auth-service-xxx.up.railway.app \
#   PLATFORM_URL=https://platform-service-xxx.up.railway.app \
#   CLIENTS_URL=https://clients-service-xxx.up.railway.app \
#   SOCIAL_URL=https://social-service-xxx.up.railway.app \
#   ./scripts/railway-set-variables.sh
#
# For DATABASE_URL: Add Postgres in Railway dashboard, then in each service's Variables,
# add AUTH_DATABASE_URL etc. and reference: ${{Postgres.DATABASE_URL}} (or create separate DBs).
# This script sets generated secrets; you must add DB URLs and service URLs in the dashboard
# or run with the URL env vars above.

set -e
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR/.."

# Check railway is linked
STATUS_JSON=$(railway status --json 2>/dev/null) || true
if [[ -z "$STATUS_JSON" ]]; then
  echo "Error: Run 'railway link' first to link this directory to your Railway project."
  exit 1
fi

# Generate secrets (same across services where needed)
JWT_SECRET=$(openssl rand -hex 32)
NEXTAUTH_SECRET=$(openssl rand -hex 32)
INTERNAL_TOKEN=$(openssl rand -hex 32)
ENCRYPTION_KEY=$(openssl rand -hex 32)
ENCRYPTION_SALT=$(openssl rand -hex 16)

# URLs - required for production; no placeholder fallbacks
BFF_URL="${BFF_URL:-}"
AUTH_URL="${AUTH_URL:-}"
PLATFORM_URL="${PLATFORM_URL:-}"
CLIENTS_URL="${CLIENTS_URL:-}"
SOCIAL_URL="${SOCIAL_URL:-}"

if [[ -z "$BFF_URL" || -z "$AUTH_URL" || -z "$PLATFORM_URL" || -z "$CLIENTS_URL" || -z "$SOCIAL_URL" ]]; then
  echo "Error: All service URLs are required for production. Get them from Railway dashboard after first deploy, then run:"
  echo "  BFF_URL=https://xxx.up.railway.app AUTH_URL=... PLATFORM_URL=... CLIENTS_URL=... SOCIAL_URL=... $0"
  exit 1
fi

echo "Setting production variables..."
echo "  URLs: BFF=$BFF_URL"
echo ""

set_var() {
  local svc="$1"
  shift
  if railway variable set -s "$svc" "$@" 2>/dev/null; then
    echo "  OK $svc ($# vars)"
  else
    echo "  FAIL $svc (service may not exist or not linked)"
  fi
}

# --- BFF ---
set_var "bff" \
  "NODE_ENV=production" \
  "JWT_SECRET=$JWT_SECRET" \
  "NEXTAUTH_SECRET=$NEXTAUTH_SECRET" \
  "NEXTAUTH_URL=$BFF_URL" \
  "AUTH_SERVICE_URL=$AUTH_URL" \
  "PLATFORM_SERVICE_URL=$PLATFORM_URL" \
  "CLIENTS_SERVICE_URL=$CLIENTS_URL" \
  "SOCIAL_SERVICE_URL=$SOCIAL_URL" \
  "INTERNAL_SERVICE_TOKEN=$INTERNAL_TOKEN"

# --- Auth service ---
set_var "auth-service" \
  "NODE_ENV=production" \
  "PORT=4001" \
  "JWT_SECRET=$JWT_SECRET" \
  "PLATFORM_SERVICE_URL=$PLATFORM_URL" \
  "CLIENTS_SERVICE_URL=$CLIENTS_URL" \
  "BASE_URL=$BFF_URL" \
  "INTERNAL_SERVICE_TOKEN=$INTERNAL_TOKEN"
# Add AUTH_DATABASE_URL in dashboard (reference Postgres) and RESEND_API_KEY for password reset emails

# --- Platform service ---
set_var "platform-service" \
  "NODE_ENV=production" \
  "PORT=4002" \
  "JWT_SECRET=$JWT_SECRET" \
  "AUTH_SERVICE_URL=$AUTH_URL" \
  "CLIENTS_SERVICE_URL=$CLIENTS_URL" \
  "BASE_URL=$BFF_URL" \
  "ENCRYPTION_KEY=$ENCRYPTION_KEY" \
  "ENCRYPTION_SALT=$ENCRYPTION_SALT" \
  "INTERNAL_SERVICE_TOKEN=$INTERNAL_TOKEN"
# Add PLATFORM_DATABASE_URL in dashboard and RESEND_API_KEY for agency invite emails

# --- Clients service ---
set_var "clients-service" \
  "NODE_ENV=production" \
  "PORT=4003" \
  "JWT_SECRET=$JWT_SECRET" \
  "PLATFORM_SERVICE_URL=$PLATFORM_URL" \
  "SOCIAL_SERVICE_URL=$SOCIAL_URL" \
  "INTERNAL_SERVICE_TOKEN=$INTERNAL_TOKEN"
# Add CLIENTS_DATABASE_URL, CLAUDE_API_KEY, RESEND_API_KEY in dashboard

# --- Social service ---
set_var "social-service" \
  "NODE_ENV=production" \
  "PORT=4004" \
  "JWT_SECRET=$JWT_SECRET" \
  "PLATFORM_SERVICE_URL=$PLATFORM_URL" \
  "CLIENTS_SERVICE_URL=$CLIENTS_URL" \
  "BASE_URL=$BFF_URL" \
  "ENCRYPTION_KEY=$ENCRYPTION_KEY" \
  "ENCRYPTION_SALT=$ENCRYPTION_SALT" \
  "INTERNAL_SERVICE_TOKEN=$INTERNAL_TOKEN"
# Add SOCIAL_DATABASE_URL, REDIS_URL, CLAUDE_API_KEY in dashboard

echo ""
echo "Done. Next steps:"
echo "  1. Add Postgres (and Redis for social) in Railway; link AUTH_DATABASE_URL, PLATFORM_DATABASE_URL, CLIENTS_DATABASE_URL, SOCIAL_DATABASE_URL, REDIS_URL"
echo "  2. Add CLAUDE_API_KEY (Anthropic) for clients and social services"
echo "  3. Add RESEND_API_KEY for auth, platform, clients (password reset + invite emails)"
echo "  4. After first deploy, run this script again with real URLs:"
echo "     BFF_URL=https://xxx.up.railway.app AUTH_URL=... PLATFORM_URL=... CLIENTS_URL=... SOCIAL_URL=... ./scripts/railway-set-variables.sh"
echo "  5. Run: railway open  (to add DB refs and remaining vars in dashboard)"
