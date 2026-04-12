#!/usr/bin/env bash
# Set NEXTAUTH_URL and BASE_URL to the public custom domain on all services that emit user-facing links.
#
# Usage (from repo root, after `railway link`):
#   ./scripts/railway-set-canonical-url.sh
#   ./scripts/railway-set-canonical-url.sh https://www.sabujipro.com
#
# Then redeploy the BFF and backend services so they pick up the new variables.
#
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR/.."

ORIGIN="${1:-https://www.sabujipro.com}"
ORIGIN="${ORIGIN%/}"

echo "Setting public URL to: $ORIGIN"
echo ""

railway variable set -s bff "NEXTAUTH_URL=$ORIGIN"
railway variable set -s bff "NEXT_PUBLIC_APP_URL=$ORIGIN" || true

railway variable set -s auth-service "BASE_URL=$ORIGIN"
railway variable set -s platform-service "BASE_URL=$ORIGIN"
railway variable set -s clients-service "BASE_URL=$ORIGIN"
railway variable set -s social-service "BASE_URL=$ORIGIN"

echo ""
echo "Done. Redeploy bff, auth-service, platform-service, clients-service, and social-service on Railway."
