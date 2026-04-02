#!/usr/bin/env bash
# Curl test for all agency dashboard menus and sub-menus.
# Use to find which endpoints return 401 (causing "auto sign out" in the app).
#
# Usage:
#   ./scripts/curl-agency-menus.sh [BFF_URL]
#   BFF_URL defaults to http://localhost:3000
#
# Required env for authenticated run:
#   TEST_USER_EMAIL, TEST_USER_PASSWORD  (agency user)
#
# Optional: TEST_PLATFORM_ADMIN_EMAIL, TEST_PLATFORM_ADMIN_PASSWORD for admin menu tests

set -e
BFF_URL="${1:-http://localhost:3000}"
COOKIE_FILE="/tmp/sabuji_agency_menus_cookies.txt"
rm -f "$COOKIE_FILE"

run_one() {
  local name="$1" method="$2" path="$3" data="${4:-}"
  local url="$BFF_URL$path"
  local code extra="-b $COOKIE_FILE -s -o /dev/null -w '%{http_code}'"
  if [[ -n "$data" ]]; then
    code=$(curl -s -o /dev/null -w '%{http_code}' -X "$method" "$url" -H "Content-Type: application/json" -d "$data" -b "$COOKIE_FILE" 2>/dev/null || echo "000")
  else
    code=$(curl -s -o /dev/null -w '%{http_code}' -X "$method" "$url" -b "$COOKIE_FILE" 2>/dev/null || echo "000")
  fi
  local status="OK"
  [[ "$code" == "401" ]] && status=">>> 401 (triggers sign out)"
  [[ "$code" == "502" ]] && status=">>> 502 (bad gateway)"
  [[ "$code" == "503" ]] && status=">>> 503 (service unavailable)"
  [[ "$code" == "403" ]] && status="403 (forbidden)"
  [[ "$code" =~ ^[45][0-9][0-9]$ ]] && [[ "$status" == "OK" ]] && status=">>> $code"
  printf "  %-50s %s\n" "$name" "$code $status"
  return 0
}

login() {
  local email="$1" pass="$2"
  local resp
  resp=$(curl -s -c "$COOKIE_FILE" -X POST "$BFF_URL/api/auth/login" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"$email\",\"password\":\"$pass\"}" 2>/dev/null || echo "{}")
  if echo "$resp" | grep -qE '"user"|"token"'; then
    return 0
  fi
  return 1
}

# --- main ---
echo "BFF_URL=$BFF_URL"
echo ""

if [[ -z "${TEST_USER_EMAIL:-}" || -z "${TEST_USER_PASSWORD:-}" ]]; then
  echo "Set TEST_USER_EMAIL and TEST_USER_PASSWORD to run authenticated agency menu tests."
  echo "Example: TEST_USER_EMAIL=agency@example.com TEST_USER_PASSWORD=secret ./scripts/curl-agency-menus.sh https://<your-bff>.up.railway.app"
  exit 0
fi

echo "=== Login (agency user) ==="
if ! login "$TEST_USER_EMAIL" "$TEST_USER_PASSWORD"; then
  echo "  FAIL Login failed"
  exit 1
fi
echo "  OK Logged in"
echo ""

echo "=== 1. Dashboard home (main menu) ==="
run_one "GET /api/auth/session" GET "/api/auth/session"
run_one "GET /api/agency/me" GET "/api/agency/me"
run_one "GET /api/clients" GET "/api/clients"
run_one "GET /api/notifications/unread-count" GET "/api/notifications/unread-count"
echo ""

echo "=== 2. Clients menu ==="
run_one "GET /api/clients" GET "/api/clients"
echo ""

echo "=== 3. Team menu ==="
run_one "GET /api/agency/users" GET "/api/agency/users"
run_one "GET /api/agency/invites" GET "/api/agency/invites"
run_one "GET /api/agency/me" GET "/api/agency/me"
echo ""

echo "=== 4. Usage & billing menu ==="
run_one "GET /api/agency/usage" GET "/api/agency/usage"
echo ""

echo "=== 5. Settings menu ==="
run_one "GET /api/agency/me" GET "/api/agency/me"
run_one "GET /api/agency/features" GET "/api/agency/features"
run_one "GET /api/agency/api-settings" GET "/api/agency/api-settings"
run_one "GET /api/auth/profile (via me/session)" GET "/api/auth/session"
echo ""

# Get first client id for client-scoped endpoints (or use placeholder to still test 401)
CLIENT_ID=""
_clients=$(curl -s -b "$COOKIE_FILE" "$BFF_URL/api/clients" 2>/dev/null || echo "[]")
if echo "$_clients" | grep -qE '"id"'; then
  CLIENT_ID=$(echo "$_clients" | grep -oE '"id":"[^"]+"' | head -1 | cut -d'"' -f4)
fi
# Placeholder so we still test client-scoped routes for 401 (404 is ok when no client)
[[ -z "$CLIENT_ID" ]] && CLIENT_ID="000000000000000000000000"

echo "=== 6. Client detail (sub-menus) — clientId=$CLIENT_ID ==="
run_one "GET /api/clients/:id" GET "/api/clients/$CLIENT_ID"
run_one "GET /api/clients/:id/strategy" GET "/api/clients/$CLIENT_ID/strategy"
run_one "GET /api/clients/:id/shares" GET "/api/clients/$CLIENT_ID/shares"
run_one "GET /api/clients/:id/content" GET "/api/clients/$CLIENT_ID/content"
run_one "GET /api/clients/:id/creatives" GET "/api/clients/$CLIENT_ID/creatives"
run_one "GET /api/clients/:id/creatives/templates" GET "/api/clients/$CLIENT_ID/creatives/templates"
run_one "GET /api/clients/:id/stakeholders" GET "/api/clients/$CLIENT_ID/stakeholders"
run_one "GET /api/clients/:id/metrics" GET "/api/clients/$CLIENT_ID/metrics"
run_one "GET /api/clients/:id/approvals" GET "/api/clients/$CLIENT_ID/approvals"
run_one "GET /api/clients/:id/brand-assets" GET "/api/clients/$CLIENT_ID/brand-assets"
run_one "GET /api/clients/:id/analysis" GET "/api/clients/$CLIENT_ID/analysis"
run_one "GET /api/clients/:id (analytics)" GET "/api/clients/$CLIENT_ID"
run_one "GET /api/social/connections?clientId" GET "/api/social/connections?clientId=$CLIENT_ID"
run_one "GET /api/agency/features (trends)" GET "/api/agency/features"
echo ""

echo "=== 7. Notifications (header) ==="
run_one "GET /api/notifications/unread-count" GET "/api/notifications/unread-count"
run_one "GET /api/notifications" GET "/api/notifications?limit=5"
echo ""

# Platform admin menus (optional)
if [[ -n "${TEST_PLATFORM_ADMIN_EMAIL:-}" && -n "${TEST_PLATFORM_ADMIN_PASSWORD:-}" ]]; then
  echo "=== 8. Platform Admin menus (platform admin user) ==="
  rm -f "$COOKIE_FILE"
  if login "$TEST_PLATFORM_ADMIN_EMAIL" "$TEST_PLATFORM_ADMIN_PASSWORD"; then
    run_one "GET /api/admin/agencies" GET "/api/admin/agencies"
    run_one "GET /api/admin/plans" GET "/api/admin/plans"
    run_one "GET /api/admin/api-settings" GET "/api/admin/api-settings"
    run_one "GET /api/admin/audit-logs" GET "/api/admin/audit-logs?page=1&limit=5"
    # Plan override needs an agency id; use first from list if available
    _agencies=$(curl -s -b "$COOKIE_FILE" "$BFF_URL/api/admin/agencies" 2>/dev/null || echo "[]")
    if echo "$_agencies" | grep -qE '"id"'; then
      AID=$(echo "$_agencies" | grep -oE '"id":"[^"]+"' | head -1 | cut -d'"' -f4)
      [[ -n "$AID" ]] && run_one "GET /api/admin/agencies/:id/plan-override" GET "/api/admin/agencies/$AID/plan-override"
    fi
  else
    echo "  SKIP Platform admin login failed"
  fi
  echo ""
fi

echo "=== Done ==="
echo "Any endpoint returning 401 will cause the app to redirect to login (auto sign out)."
echo "502/503 usually mean the backend service is down or unreachable."
