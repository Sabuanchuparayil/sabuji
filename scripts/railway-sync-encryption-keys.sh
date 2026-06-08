#!/usr/bin/env bash
# Sync ENCRYPTION_KEY + ENCRYPTION_SALT from the canonical source service to all others.
#
# ApiProviderConfig and PlatformSetting rows in platform-service DB were encrypted
# with the key that was active when keys were saved. social-service had the original
# production key before a later rotation broke cross-service decrypt.
#
# Usage (from repo root, after `railway link`):
#   ./scripts/railway-sync-encryption-keys.sh
#   SOURCE_SERVICE=platform-service ./scripts/railway-sync-encryption-keys.sh
#
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR/.."

SOURCE_SERVICE="${SOURCE_SERVICE:-social-service}"
TARGETS=(bff auth-service platform-service clients-service intelligence-service)

if ! railway whoami &>/dev/null; then
  echo "Error: Run railway login"
  exit 1
fi

get_var() {
  local svc="$1" key="$2"
  railway variable list -s "$svc" --kv 2>/dev/null | rg "^${key}=" | cut -d= -f2- || true
}

ENCRYPTION_KEY="$(get_var "$SOURCE_SERVICE" "ENCRYPTION_KEY")"
ENCRYPTION_SALT="$(get_var "$SOURCE_SERVICE" "ENCRYPTION_SALT")"

if [[ -z "$ENCRYPTION_KEY" ]]; then
  echo "Error: ENCRYPTION_KEY not set on $SOURCE_SERVICE"
  exit 1
fi
if [[ -z "$ENCRYPTION_SALT" ]]; then
  echo "Error: ENCRYPTION_SALT not set on $SOURCE_SERVICE"
  exit 1
fi

echo "Syncing encryption vars from $SOURCE_SERVICE to: ${TARGETS[*]}"
echo "  ENCRYPTION_KEY length: ${#ENCRYPTION_KEY} chars"
echo "  ENCRYPTION_SALT length: ${#ENCRYPTION_SALT} chars"
echo ""

for svc in "${TARGETS[@]}"; do
  if [[ "$svc" == "$SOURCE_SERVICE" ]]; then
    echo "  SKIP $svc (source)"
    continue
  fi
  echo "  Setting $svc (Railway may take 20–40s per service)..."
  if railway variable set -s "$svc" "ENCRYPTION_KEY=$ENCRYPTION_KEY" "ENCRYPTION_SALT=$ENCRYPTION_SALT"; then
    echo "  OK   $svc"
  else
    echo "  FAIL $svc"
    exit 1
  fi
done

echo ""
echo "Done. Railway will redeploy affected services."
echo "Verify: Admin → API Settings → Test (should decrypt DB keys without env fallback)."
