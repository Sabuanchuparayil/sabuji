#!/usr/bin/env bash
# Verify Railway project link and list variables for each Sabuji service via CLI.
#
# Prerequisites: railway login && railway link   (from repo root)
#
# Usage:
#   ./scripts/railway-verify-config.sh        # summary per service + missing required
#   ./scripts/railway-verify-config.sh --all  # same + full variable list (names only)
#
# Requires: Railway CLI (npm i -g @railway/cli or pnpm add -g @railway/cli)

set -e
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR/.."

SHOW_ALL=false
[[ "${1:-}" == "--all" ]] && SHOW_ALL=true

echo "=== Railway CLI verification ==="
if ! railway whoami &>/dev/null; then
  echo "Error: Not logged in. Run: railway login"
  exit 1
fi
echo "Logged in: $(railway whoami 2>/dev/null || true)"
echo ""

STATUS_JSON=$(railway status --json 2>/dev/null) || true
if [[ -z "$STATUS_JSON" ]]; then
  echo "Error: Not linked to a project. From repo root run: railway link"
  exit 1
fi
echo "Project linked. Fetching service list..."
echo ""

# Required variables per service (must match docs/RAILWAY_VARIABLES_CHECKLIST.md)
required_bff="NEXTAUTH_URL NEXTAUTH_SECRET JWT_SECRET AUTH_SERVICE_URL PLATFORM_SERVICE_URL CLIENTS_SERVICE_URL SOCIAL_SERVICE_URL INTERNAL_SERVICE_TOKEN NODE_ENV"
required_auth_service="AUTH_DATABASE_URL JWT_SECRET PORT PLATFORM_SERVICE_URL CLIENTS_SERVICE_URL BASE_URL INTERNAL_SERVICE_TOKEN NODE_ENV"
required_platform_service="PLATFORM_DATABASE_URL JWT_SECRET PORT AUTH_SERVICE_URL CLIENTS_SERVICE_URL BASE_URL ENCRYPTION_KEY ENCRYPTION_SALT INTERNAL_SERVICE_TOKEN NODE_ENV"
required_clients_service="CLIENTS_DATABASE_URL JWT_SECRET PORT PLATFORM_SERVICE_URL SOCIAL_SERVICE_URL INTERNAL_SERVICE_TOKEN NODE_ENV"
required_social_service="SOCIAL_DATABASE_URL JWT_SECRET PORT PLATFORM_SERVICE_URL CLIENTS_SERVICE_URL BASE_URL ENCRYPTION_KEY ENCRYPTION_SALT INTERNAL_SERVICE_TOKEN NODE_ENV"
required_intelligence_service="JWT_SECRET INTERNAL_SERVICE_TOKEN NODE_ENV"
required_marketplace_service="MARKETPLACE_DATABASE_URL JWT_SECRET PORT INTERNAL_SERVICE_TOKEN NODE_ENV"

SERVICES="bff auth-service platform-service clients-service social-service intelligence-service marketplace-service"

for SVC in $SERVICES; do
  echo "--- $SVC ---"
  # Use --kv for reliable KEY=VALUE lines (values may be redacted)
  VARS_RAW=$(railway variable list -s "$SVC" --kv 2>/dev/null) || true
  if [[ -z "$VARS_RAW" ]]; then
    echo "  Status: service not found or no access (run: railway variable list -s $SVC)"
    echo ""
    continue
  fi

  # Extract variable names from KEY=VALUE (first = separates key from value)
  VAR_NAMES=""
  while IFS= read -r line; do
    [[ -z "$line" ]] && continue
    key="${line%%=*}"
    key="${key// /}"
    [[ -z "$key" ]] && continue
    VAR_NAMES="$VAR_NAMES $key"
  done <<< "$VARS_RAW"

  # Which required list?
  req_var="required_${SVC//-/_}"
  REQUIRED="${!req_var:-}"
  MISSING=""
  for k in $REQUIRED; do
    if [[ "$VAR_NAMES" != *" $k "* && "$VAR_NAMES" != *"$k "* && "$VAR_NAMES" != *" $k"* ]]; then
      MISSING="$MISSING $k"
    fi
  done

  COUNT=$(echo $VAR_NAMES | wc -w | tr -d ' ')
  if [[ -z "$MISSING" ]]; then
    echo "  Required: all set"
  else
    echo "  Required MISSING:$MISSING"
  fi
  echo "  Total variables: $COUNT"

  if [[ "$SHOW_ALL" == true ]]; then
    echo "  Set variables:"
    for v in $VAR_NAMES; do echo "    $v"; done
  fi
  echo ""
done

echo "=== Done ==="
echo "Full list for one service: railway variable list -s <service>"
echo "Set a variable:            railway variable set -s <service> KEY=value"
echo ""
echo "Optional (not in required check):"
echo "  clients-service Pulse footprint: GOOGLE_CSE_API_KEY GOOGLE_CSE_CX NEWS_API_KEY YOUTUBE_DATA_API_KEY"
echo "  bff when intelligence/marketplace deployed: INTELLIGENCE_SERVICE_URL MARKETPLACE_SERVICE_URL"
