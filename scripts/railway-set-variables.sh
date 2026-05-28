#!/usr/bin/env bash
# Configure environment variables for all Sabuji services via Railway CLI.
#
# Prerequisites: railway login, railway link (from repo root).
#
# Usage:
#   ./scripts/railway-set-variables.sh              # Try to fetch domains via CLI, then set secrets + URLs
#   ./scripts/railway-set-variables.sh --secrets-only   # Only set NODE_ENV, PORT, and generated secrets (no URLs)
#   BFF_URL=https://xxx.up.railway.app AUTH_URL=... ./scripts/railway-set-variables.sh   # Use env vars for URLs
#
# Database URLs (AUTH_DATABASE_URL, PLATFORM_DATABASE_URL, etc.): add in Railway dashboard
# as variable references, e.g. AUTH_DATABASE_URL = ${{Postgres.DATABASE_URL}}
#
# API keys: use ./scripts/railway-set-api-keys.sh after setting CLAUDE_API_KEY, BREVO_API_KEY, etc.

set -e
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR/.."

SECRETS_ONLY=false
[[ "${1:-}" == "--secrets-only" ]] && SECRETS_ONLY=true

# Check railway is linked
STATUS_JSON=$(railway status --json 2>/dev/null) || true
if [[ -z "$STATUS_JSON" ]]; then
  echo "Error: Run 'railway link' first to link this directory to your Railway project."
  exit 1
fi

# Generate secrets (same across services where needed)
# IMPORTANT: ENCRYPTION_KEY encrypts admin panel settings in the DB. Changing it makes
# all stored settings unreadable. Always export the EXISTING key before re-running.
JWT_SECRET="${JWT_SECRET:-$(openssl rand -hex 32)}"
NEXTAUTH_SECRET="${NEXTAUTH_SECRET:-$(openssl rand -hex 32)}"
INTERNAL_TOKEN="${INTERNAL_SERVICE_TOKEN:-$(openssl rand -hex 32)}"
if [[ -z "${ENCRYPTION_KEY:-}" ]]; then
  # Try to read existing key from Railway to avoid generating a new one that orphans DB data
  EXISTING_ENC=$(railway variable list -s platform-service --kv 2>/dev/null | grep '^ENCRYPTION_KEY=' | cut -d= -f2- || true)
  if [[ -n "$EXISTING_ENC" ]]; then
    ENCRYPTION_KEY="$EXISTING_ENC"
    echo "  (reusing existing ENCRYPTION_KEY from platform-service)"
  else
    ENCRYPTION_KEY="$(openssl rand -hex 32)"
    echo "  (generated NEW ENCRYPTION_KEY — save it securely)"
  fi
fi
if [[ -z "${ENCRYPTION_SALT:-}" ]]; then
  EXISTING_SALT=$(railway variable list -s platform-service --kv 2>/dev/null | grep '^ENCRYPTION_SALT=' | cut -d= -f2- || true)
  if [[ -n "$EXISTING_SALT" ]]; then
    ENCRYPTION_SALT="$EXISTING_SALT"
  else
    ENCRYPTION_SALT="$(openssl rand -hex 16)"
  fi
fi

# URLs from env or try to fetch via CLI (railway domain -s <service>)
# Optional: set CANONICAL_PUBLIC_URL=https://www.sabujipro.com so NEXTAUTH_URL / BASE_URL use your
# custom domain instead of *.up.railway.app (recommended for production).
BFF_URL="${BFF_URL:-}"
CANONICAL_PUBLIC_URL="${CANONICAL_PUBLIC_URL:-}"
AUTH_URL="${AUTH_URL:-}"
PLATFORM_URL="${PLATFORM_URL:-}"
CLIENTS_URL="${CLIENTS_URL:-}"
SOCIAL_URL="${SOCIAL_URL:-}"
INTELLIGENCE_URL="${INTELLIGENCE_URL:-}"

if [[ "$SECRETS_ONLY" != true ]]; then
  echo "Fetching service domains from Railway (if not set)..."
  fetch_domain() {
    local out
    # Prefer JSON: first *.up.railway.app domain when present (skip human-readable banner lines).
    out=$(railway domain -s "$1" --json 2>/dev/null | jq -r '.domains[]? | select(test("\\.up\\.railway\\.app$"))' 2>/dev/null | head -1)
    if [[ -z "$out" ]]; then
      out=$(railway domain -s "$1" --json 2>/dev/null | jq -r '.domains[0]? // empty' 2>/dev/null)
    fi
    out=$(echo "$out" | tr -d '\r\n' | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')
    if [[ -n "$out" ]]; then
      [[ "$out" != https://* ]] && out="https://$out"
      echo "$out"
    fi
  }
  [[ -z "$BFF_URL" ]] && BFF_URL=$(fetch_domain "bff")
  [[ -z "$AUTH_URL" ]] && AUTH_URL=$(fetch_domain "auth-service")
  [[ -z "$PLATFORM_URL" ]] && PLATFORM_URL=$(fetch_domain "platform-service")
  [[ -z "$CLIENTS_URL" ]] && CLIENTS_URL=$(fetch_domain "clients-service")
  [[ -z "$SOCIAL_URL" ]] && SOCIAL_URL=$(fetch_domain "social-service")
  [[ -z "$INTELLIGENCE_URL" ]] && INTELLIGENCE_URL=$(fetch_domain "intelligence-service")
fi

# Public browser origin: prefer custom domain when set (links, OAuth cookies, emails)
BFF_PUBLIC="${CANONICAL_PUBLIC_URL:-$BFF_URL}"
BFF_PUBLIC="${BFF_PUBLIC%/}"

echo "Setting variables via Railway CLI..."
echo "  JWT_SECRET, NEXTAUTH_SECRET, INTERNAL_SERVICE_TOKEN, ENCRYPTION_* (generated)"
if [[ -n "$BFF_URL" ]]; then echo "  BFF_URL=$BFF_URL"; else echo "  BFF_URL: (not set - add in dashboard or pass BFF_URL=...)"; fi
if [[ -n "$CANONICAL_PUBLIC_URL" ]]; then echo "  CANONICAL_PUBLIC_URL=$CANONICAL_PUBLIC_URL (overrides NEXTAUTH_URL / BASE_URL for user-facing URLs)"; fi
echo ""

set_var() {
  local svc="$1"
  shift
  local args=()
  for arg in "$@"; do
    [[ -n "$arg" ]] && args+=("$arg")
  done
  if [[ ${#args[@]} -eq 0 ]]; then return; fi
  if railway variable set -s "$svc" "${args[@]}" 2>/dev/null; then
    echo "  OK $svc (${#args[@]} vars)"
  else
    echo "  FAIL $svc (service may not exist)"
  fi
}

# Warn about missing required URLs (services will fail without them)
MISSING_URLS=""
[[ -z "$BFF_URL" ]] && MISSING_URLS="$MISSING_URLS BFF_URL"
[[ -z "$AUTH_URL" ]] && MISSING_URLS="$MISSING_URLS AUTH_URL"
[[ -z "$PLATFORM_URL" ]] && MISSING_URLS="$MISSING_URLS PLATFORM_URL"
[[ -z "$CLIENTS_URL" ]] && MISSING_URLS="$MISSING_URLS CLIENTS_URL"
[[ -z "$SOCIAL_URL" ]] && MISSING_URLS="$MISSING_URLS SOCIAL_URL"
if [[ -n "$MISSING_URLS" && "$SECRETS_ONLY" != true ]]; then
  echo "  WARNING: Missing required URLs:$MISSING_URLS"
  echo "  Services need these to communicate. Get them from Railway dashboard (Settings → Domains)"
  echo "  and re-run with e.g.: BFF_URL=https://... AUTH_URL=... $0"
  echo ""
fi

# --- BFF ---
bff_vars=("NODE_ENV=production" "JWT_SECRET=$JWT_SECRET" "NEXTAUTH_SECRET=$NEXTAUTH_SECRET" "INTERNAL_SERVICE_TOKEN=$INTERNAL_TOKEN")
[[ -n "$BFF_PUBLIC" ]] && bff_vars+=("NEXTAUTH_URL=$BFF_PUBLIC")
[[ -n "$AUTH_URL" ]] && bff_vars+=("AUTH_SERVICE_URL=$AUTH_URL")
[[ -n "$PLATFORM_URL" ]] && bff_vars+=("PLATFORM_SERVICE_URL=$PLATFORM_URL")
[[ -n "$CLIENTS_URL" ]] && bff_vars+=("CLIENTS_SERVICE_URL=$CLIENTS_URL")
[[ -n "$SOCIAL_URL" ]] && bff_vars+=("SOCIAL_SERVICE_URL=$SOCIAL_URL")
[[ -n "$INTELLIGENCE_URL" ]] && bff_vars+=("INTELLIGENCE_SERVICE_URL=$INTELLIGENCE_URL")
set_var "bff" "${bff_vars[@]}"

# --- Auth service ---
auth_vars=("NODE_ENV=production" "PORT=4001" "JWT_SECRET=$JWT_SECRET" "INTERNAL_SERVICE_TOKEN=$INTERNAL_TOKEN")
[[ -n "$BFF_PUBLIC" ]] && auth_vars+=("BASE_URL=$BFF_PUBLIC")
[[ -n "$PLATFORM_URL" ]] && auth_vars+=("PLATFORM_SERVICE_URL=$PLATFORM_URL")
[[ -n "$CLIENTS_URL" ]] && auth_vars+=("CLIENTS_SERVICE_URL=$CLIENTS_URL")
set_var "auth-service" "${auth_vars[@]}"
# Add AUTH_DATABASE_URL in dashboard: ${{Postgres.DATABASE_URL}}

# --- Platform service ---
plat_vars=("NODE_ENV=production" "PORT=4002" "JWT_SECRET=$JWT_SECRET" "ENCRYPTION_KEY=$ENCRYPTION_KEY" "ENCRYPTION_SALT=$ENCRYPTION_SALT" "INTERNAL_SERVICE_TOKEN=$INTERNAL_TOKEN")
[[ -n "$AUTH_URL" ]] && plat_vars+=("AUTH_SERVICE_URL=$AUTH_URL")
[[ -n "$CLIENTS_URL" ]] && plat_vars+=("CLIENTS_SERVICE_URL=$CLIENTS_URL")
[[ -n "$BFF_PUBLIC" ]] && plat_vars+=("BASE_URL=$BFF_PUBLIC")
set_var "platform-service" "${plat_vars[@]}"
# Add PLATFORM_DATABASE_URL in dashboard

# --- Clients service ---
clients_vars=("NODE_ENV=production" "PORT=4003" "JWT_SECRET=$JWT_SECRET" "INTERNAL_SERVICE_TOKEN=$INTERNAL_TOKEN")
[[ -n "$PLATFORM_URL" ]] && clients_vars+=("PLATFORM_SERVICE_URL=$PLATFORM_URL")
[[ -n "$SOCIAL_URL" ]] && clients_vars+=("SOCIAL_SERVICE_URL=$SOCIAL_URL")
[[ -n "$INTELLIGENCE_URL" ]] && clients_vars+=("INTELLIGENCE_SERVICE_URL=$INTELLIGENCE_URL")
[[ -n "$BFF_PUBLIC" ]] && clients_vars+=("BASE_URL=$BFF_PUBLIC")
set_var "clients-service" "${clients_vars[@]}"
# Add CLIENTS_DATABASE_URL in dashboard; CLAUDE_API_KEY via railway-set-api-keys.sh

# --- Social service ---
social_vars=("NODE_ENV=production" "PORT=4004" "JWT_SECRET=$JWT_SECRET" "ENCRYPTION_KEY=$ENCRYPTION_KEY" "ENCRYPTION_SALT=$ENCRYPTION_SALT" "INTERNAL_SERVICE_TOKEN=$INTERNAL_TOKEN")
[[ -n "$PLATFORM_URL" ]] && social_vars+=("PLATFORM_SERVICE_URL=$PLATFORM_URL")
[[ -n "$CLIENTS_URL" ]] && social_vars+=("CLIENTS_SERVICE_URL=$CLIENTS_URL")
[[ -n "$BFF_PUBLIC" ]] && social_vars+=("BASE_URL=$BFF_PUBLIC")
set_var "social-service" "${social_vars[@]}"
# Add SOCIAL_DATABASE_URL, REDIS_URL in dashboard

# --- Intelligence service (optional) ---
intel_vars=("NODE_ENV=production" "PORT=4007" "JWT_SECRET=$JWT_SECRET" "INTERNAL_SERVICE_TOKEN=$INTERNAL_TOKEN")
[[ -n "$PLATFORM_URL" ]] && intel_vars+=("PLATFORM_SERVICE_URL=$PLATFORM_URL")
set_var "intelligence-service" "${intel_vars[@]}"

echo ""
echo "Done. Next steps:"
echo "  1. Database URLs: In Railway dashboard add for each service: AUTH_DATABASE_URL, PLATFORM_DATABASE_URL, etc. = \${{Postgres.DATABASE_URL}}"
echo "  2. Social: add REDIS_URL = \${{Redis.REDIS_URL}} if using Redis"
echo "  3. API keys: export CLAUDE_API_KEY=... BREVO_API_KEY=... && ./scripts/railway-set-api-keys.sh"
echo "     Pulse footprint (optional): export SERPER_API_KEY=... NEWS_API_KEY=... YOUTUBE_DATA_API_KEY=... && ./scripts/railway-set-api-keys.sh"
echo "  4. If any service URL was missing, get it from dashboard (Settings → Domains) and run:"
echo "     BFF_URL=https://... AUTH_URL=... PLATFORM_URL=... CLIENTS_URL=... SOCIAL_URL=... \\"
echo "     INTELLIGENCE_URL=https://... ./scripts/railway-set-variables.sh"
echo "  5. Verify: ./scripts/railway-verify-config.sh"
