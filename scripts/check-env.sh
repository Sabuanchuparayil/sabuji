#!/usr/bin/env bash
# Check required environment variables for Sabuji.
# Run: railway run ./scripts/check-env.sh   (to validate production)
# Or: source .env && ./scripts/check-env.sh

set -e
missing=0

check() {
  local key="$1"
  local val="${!key}"
  if [[ -z "$val" || "$val" == *"<"* || "$val" == *"localhost"* ]]; then
    echo "  ❌ $key (missing or invalid)"
    ((missing++)) || true
  else
    echo "  ✓ $key"
  fi
}

echo "BFF (Next.js):"
check NEXTAUTH_URL
check NEXTAUTH_SECRET
check JWT_SECRET
check PLATFORM_SERVICE_URL
check AUTH_SERVICE_URL
check CLIENTS_SERVICE_URL
check SOCIAL_SERVICE_URL
check INTERNAL_SERVICE_TOKEN

echo ""
if [[ $missing -gt 0 ]]; then
  echo "Missing/invalid: $missing variables"
  echo "Production: Use public URLs (https://xxx.up.railway.app), not localhost or .railway.internal"
  exit 1
fi
echo "All required variables present"
