#!/usr/bin/env bash
# Audit Railway env consistency: tokens, service URLs, billing keys, BASE_URL alignment.
#
# Usage (from repo root, after `railway link`):
#   ./scripts/railway-audit-full.sh
#
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR/.."

CANONICAL="${CANONICAL_URL:-https://www.sabujipro.com}"
CANONICAL="${CANONICAL%/}"

echo "=== Sabuji Railway audit ==="
echo "Canonical public URL: $CANONICAL"
echo ""

if ! railway whoami &>/dev/null; then
  echo "Error: Run railway login"
  exit 1
fi

get_var() {
  local svc="$1" key="$2"
  railway variable list -s "$svc" --kv 2>/dev/null | rg "^${key}=" | cut -d= -f2- || true
}

SERVICES="bff auth-service platform-service clients-service social-service intelligence-service"

echo "--- INTERNAL_SERVICE_TOKEN (must match on all services) ---"
REF_TOKEN=""
MISMATCH=0
for svc in $SERVICES; do
  tok=$(get_var "$svc" "INTERNAL_SERVICE_TOKEN")
  if [[ -z "$tok" ]]; then
    echo "  MISSING $svc"
    MISMATCH=1
  elif [[ -z "$REF_TOKEN" ]]; then
    REF_TOKEN="$tok"
    echo "  OK   $svc (${tok:0:12}...)"
  elif [[ "$tok" == "$REF_TOKEN" ]]; then
    echo "  OK   $svc (${tok:0:12}...)"
  else
    echo "  MISMATCH $svc (${tok:0:12}...)"
    MISMATCH=1
  fi
done
echo ""

echo "--- JWT_SECRET (must match on all services) ---"
REF_JWT=""
for svc in $SERVICES; do
  jwt=$(get_var "$svc" "JWT_SECRET")
  if [[ -z "$jwt" ]]; then
    echo "  MISSING $svc"
    MISMATCH=1
  elif [[ -z "$REF_JWT" ]]; then
    REF_JWT="$jwt"
    echo "  OK   $svc"
  elif [[ "$jwt" == "$REF_JWT" ]]; then
    echo "  OK   $svc"
  else
    echo "  MISMATCH $svc"
    MISMATCH=1
  fi
done
echo ""

echo "--- Service URLs (bff should use *.railway.internal) ---"
for key in AUTH_SERVICE_URL PLATFORM_SERVICE_URL CLIENTS_SERVICE_URL SOCIAL_SERVICE_URL INTELLIGENCE_SERVICE_URL; do
  val=$(get_var "bff" "$key")
  if [[ -z "$val" ]]; then
    echo "  MISSING bff/$key"
    MISMATCH=1
  elif [[ "$val" == *".railway.internal"* ]]; then
    echo "  OK   bff/$key=$val"
  else
    echo "  WARN bff/$key=$val (expected railway.internal for private networking)"
    MISMATCH=1
  fi
done
echo ""

echo "--- Public URL alignment (NEXTAUTH_URL / BASE_URL → $CANONICAL) ---"
nextauth=$(get_var "bff" "NEXTAUTH_URL")
if [[ "$nextauth" == "$CANONICAL" ]]; then
  echo "  OK   bff/NEXTAUTH_URL=$nextauth"
else
  echo "  WARN bff/NEXTAUTH_URL=$nextauth (expected $CANONICAL)"
  echo "       Fix: ./scripts/railway-set-canonical-url.sh $CANONICAL"
  MISMATCH=1
fi
for svc in auth-service platform-service clients-service social-service; do
  base=$(get_var "$svc" "BASE_URL")
  if [[ "$base" == "$CANONICAL" ]]; then
    echo "  OK   $svc/BASE_URL=$base"
  else
    echo "  WARN $svc/BASE_URL=$base (expected $CANONICAL)"
    MISMATCH=1
  fi
done
echo ""

echo "--- ENCRYPTION_KEY (platform-service + social-service must match) ---"
enc_plat=$(get_var "platform-service" "ENCRYPTION_KEY")
enc_social=$(get_var "social-service" "ENCRYPTION_KEY")
salt_plat=$(get_var "platform-service" "ENCRYPTION_SALT")
salt_social=$(get_var "social-service" "ENCRYPTION_SALT")
if [[ -n "$enc_plat" && "$enc_plat" == "$enc_social" ]]; then
  echo "  OK   ENCRYPTION_KEY matches on platform-service + social-service"
else
  echo "  WARN ENCRYPTION_KEY mismatch or missing (admin panel keys show 'decryption failed')"
  MISMATCH=1
fi
if [[ -n "$salt_plat" && "$salt_plat" == "$salt_social" ]]; then
  echo "  OK   ENCRYPTION_SALT matches"
else
  echo "  WARN ENCRYPTION_SALT mismatch or missing"
  MISMATCH=1
fi
echo ""

echo "--- Billing (Stripe) ---"
stripe_bff=$(get_var "bff" "STRIPE_SECRET_KEY")
stripe_plat=$(get_var "platform-service" "STRIPE_SECRET_KEY")
if [[ -n "$stripe_bff" ]]; then
  echo "  OK   bff/STRIPE_SECRET_KEY set (${stripe_bff:0:10}...)"
else
  echo "  MISSING bff/STRIPE_SECRET_KEY — credit checkout returns 503"
  MISMATCH=1
fi
if [[ -n "$stripe_plat" ]]; then
  echo "  OK   platform-service/STRIPE_SECRET_KEY set"
else
  echo "  WARN platform-service/STRIPE_SECRET_KEY not set (admin env fallback disabled)"
fi
webhook=$(get_var "bff" "STRIPE_WEBHOOK_SECRET")
if [[ -n "$webhook" ]]; then
  echo "  OK   bff/STRIPE_WEBHOOK_SECRET set"
else
  echo "  WARN bff/STRIPE_WEBHOOK_SECRET not set (paid credits won't auto-apply)"
fi
echo ""

echo "--- Admin panel vs Railway ---"
echo "  Admin API Settings store keys encrypted in platform DB (not auto-synced to Railway)."
echo "  Set Railway vars with: export STRIPE_SECRET_KEY=... && ./scripts/railway-set-api-keys.sh"
echo "  Or re-save keys in Admin after ENCRYPTION_KEY is stable (Remove → Update)."
echo ""

if [[ "$MISMATCH" -eq 0 ]]; then
  echo "=== Result: PASS (no critical mismatches) ==="
else
  echo "=== Result: ISSUES FOUND — see WARN/MISSING above ==="
  exit 1
fi
