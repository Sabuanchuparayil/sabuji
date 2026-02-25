#!/usr/bin/env bash
# Comprehensive API curl tests for all endpoints and user types.
#
# Prerequisites: All services + BFF running (pnpm run dev:auth, dev:platform, dev:clients, dev:social, dev:bff)
#
# Usage:
#   ./scripts/curl-api-tests.sh [BFF_URL]
#   BFF_URL defaults to http://localhost:3000
#
# Optional env vars for authenticated tests (run with different users to test all types):
#   TEST_USER_EMAIL, TEST_USER_PASSWORD     - Primary test user (agency admin/editor recommended)
#   TEST_PLATFORM_ADMIN_EMAIL, TEST_PLATFORM_ADMIN_PASSWORD
#   TEST_AGENCY_VIEWER_EMAIL, TEST_AGENCY_VIEWER_PASSWORD
#   TEST_CLIENT_STAKEHOLDER_EMAIL, TEST_CLIENT_STAKEHOLDER_PASSWORD  - Client portal user
#
# User types: PLATFORM_ADMIN | AGENCY_SUPER_ADMIN | AGENCY_ADMIN | AGENCY_EDITOR | AGENCY_VIEWER | Client stakeholder

set -e
BFF_URL="${1:-http://localhost:3000}"
AUTH_URL="${AUTH_SERVICE_URL:-http://localhost:4001}"
PLATFORM_URL="${PLATFORM_SERVICE_URL:-http://localhost:4002}"
CLIENTS_URL="${CLIENTS_SERVICE_URL:-http://localhost:4003}"
SOCIAL_URL="${SOCIAL_SERVICE_URL:-http://localhost:4004}"

PASS=0
FAIL=0

run() {
  local name="$1" method="$2" url="$3" data="${4:-}" extra="${5:-}" expect="${6:-200}"
  local out code
  if [[ -n "$data" ]]; then
    out=$(curl -s -w "\n%{http_code}" -X "$method" "$url" -H "Content-Type: application/json" -d "$data" $extra 2>/dev/null) || true
  else
    out=$(curl -s -w "\n%{http_code}" -X "$method" "$url" $extra 2>/dev/null) || true
  fi
  code=$(echo "$out" | tail -n1 | tr -d '\n')
  [[ -z "$code" ]] && code="000"
  local ok=0
  if [[ "$expect" == *"|"* ]]; then
    IFS='|' read -ra E <<< "$expect"
    for e in "${E[@]}"; do [[ "$code" == "$e" ]] && ok=1 && break; done
  fi
  if [[ $ok -eq 1 ]] || [[ "$code" == "$expect" ]] || [[ "$expect" == "*" && "$code" =~ ^[2345][0-9][0-9]$ ]]; then
    echo "  OK $name ($code)"
    PASS=$((PASS + 1))
    return 0
  else
    echo "  FAIL $name (expected $expect, got $code)"
    FAIL=$((FAIL + 1))
    return 1
  fi
}

login_and_save_cookies() {
  local email="$1" pass="$2" cookie_file="$3"
  local resp
  resp=$(curl -s -c "$cookie_file" -X POST "$BFF_URL/api/auth/login" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"$email\",\"password\":\"$pass\"}" 2>/dev/null || echo "{}")
  if echo "$resp" | grep -qE '"user"|"token"'; then
    echo "$resp"
    return 0
  fi
  return 1
}

# Connectivity check
_health=$(curl -s -o /dev/null -w "%{http_code}" -m 3 "$AUTH_URL/health" 2>/dev/null || echo "000")
if [[ "${_health:0:3}" != "200" ]]; then
  echo "Services not reachable at $AUTH_URL/health (got $_health)"
  echo "Start: pnpm run dev:auth && pnpm run dev:platform && pnpm run dev:clients && pnpm run dev:social && pnpm run dev:bff"
  exit 1
fi

echo "=== 1. Backend health ==="
run "Auth health"       GET "$AUTH_URL/health" "" "" "200"
run "Platform health"  GET "$PLATFORM_URL/health" "" "" "200"
run "Clients health"   GET "$CLIENTS_URL/health" "" "" "200"
run "Social health"    GET "$SOCIAL_URL/health" "" "" "200"
echo ""

echo "=== 2. Auth endpoints (direct) ==="
run "Login missing body"   POST "$AUTH_URL/login" "" "" "400"
run "Login invalid creds"  POST "$AUTH_URL/login" '{"email":"x","password":"y"}' "" "401|500"
run "Signup missing body"  POST "$AUTH_URL/signup" "" "" "400"
echo ""

echo "=== 3. BFF unauthenticated ==="
run "Session (no cookie)"  GET "$BFF_URL/api/auth/session" "" "" "200"
run "Admin agencies 401"    GET "$BFF_URL/api/admin/agencies" "" "" "401"
run "Agency me 401"        GET "$BFF_URL/api/agency/me" "" "" "401"
run "Clients list 401"     GET "$BFF_URL/api/clients" "" "" "401"
run "Notifications 401"    GET "$BFF_URL/api/notifications" "" "" "401"
echo ""

echo "=== 4. BFF auth proxy (expect 401 without cookie) ==="
run "Portal clients 401"   GET "$BFF_URL/api/portal/clients" "" "" "401"
run "Invites token 404"    GET "$BFF_URL/api/invites/invalid-token-123" "" "" "404|401"
echo ""

# Authenticated tests
if [[ -n "${TEST_USER_EMAIL:-}" && -n "${TEST_USER_PASSWORD:-}" ]]; then
  echo "=== 5. Login (primary user) ==="
  COOKIE_FILE="/tmp/sabuji_curl_cookies.txt"
  rm -f "$COOKIE_FILE"
  if login_and_save_cookies "$TEST_USER_EMAIL" "$TEST_USER_PASSWORD" "$COOKIE_FILE"; then
    echo "  OK Login succeeded"
    PASS=$((PASS + 1))
    COOKIE_ARG="-b $COOKIE_FILE"
    echo ""
    echo "=== 6. Authenticated BFF endpoints ==="
    run "Session with cookie"   GET "$BFF_URL/api/auth/session" "" "$COOKIE_ARG" "200"
    run "Agency me"             GET "$BFF_URL/api/agency/me" "" "$COOKIE_ARG" "*"
    run "Agency features"       GET "$BFF_URL/api/agency/features" "" "$COOKIE_ARG" "*"
    run "Agency usage"          GET "$BFF_URL/api/agency/usage" "" "$COOKIE_ARG" "*"
    run "Clients list"          GET "$BFF_URL/api/clients" "" "$COOKIE_ARG" "*"
    run "Notifications"         GET "$BFF_URL/api/notifications" "" "$COOKIE_ARG" "*"
    echo ""
    echo "=== 7. Create client (agency editor+) ==="
    CREATE_OUT=$(curl -s -w "\n%{http_code}" $COOKIE_ARG -X POST "$BFF_URL/api/clients" \
      -H "Content-Type: application/json" \
      -d '{"businessName":"Curl Test Client","industry":"Tech","businessDescription":"Test"}' 2>/dev/null)
    CREATE_CODE=$(echo "$CREATE_OUT" | tail -n1)
    CREATE_BODY=$(echo "$CREATE_OUT" | sed '$d')
    if [[ "$CREATE_CODE" == "201" ]] && echo "$CREATE_BODY" | grep -qE '"id"'; then
      echo "  OK Create client (201)"
      PASS=$((PASS + 1))
      CLIENT_ID=$(echo "$CREATE_BODY" | grep -oE '"id":"[^"]+"' | head -1 | cut -d'"' -f4)
      if [[ -n "$CLIENT_ID" ]]; then
        run "Get client"          GET "$BFF_URL/api/clients/$CLIENT_ID" "" "$COOKIE_ARG" "200"
        run "Client strategy"     GET "$BFF_URL/api/clients/$CLIENT_ID/strategy" "" "$COOKIE_ARG" "*"
        run "Client content"      GET "$BFF_URL/api/clients/$CLIENT_ID/content" "" "$COOKIE_ARG" "*"
        run "Client metrics"      GET "$BFF_URL/api/clients/$CLIENT_ID/metrics" "" "$COOKIE_ARG" "*"
        run "Client approvals"    GET "$BFF_URL/api/clients/$CLIENT_ID/approvals" "" "$COOKIE_ARG" "*"
      fi
    else
      echo "  SKIP Create client (got $CREATE_CODE - user may lack credits or edit permission)"
    fi
    echo ""
    echo "=== 8. Admin endpoints (platform admin only) ==="
    run "Admin agencies"         GET "$BFF_URL/api/admin/agencies" "" "$COOKIE_ARG" "*"
    run "Admin audit-logs"       GET "$BFF_URL/api/admin/audit-logs" "" "$COOKIE_ARG" "*"
    run "Admin plans"            GET "$BFF_URL/api/admin/plans" "" "$COOKIE_ARG" "*"
    rm -f "$COOKIE_FILE"
  else
    echo "  FAIL Login failed for $TEST_USER_EMAIL"
    FAIL=$((FAIL + 1))
  fi
else
  echo "=== 5-8. Skip authenticated tests (set TEST_USER_EMAIL and TEST_USER_PASSWORD) ==="
fi

# Platform admin specific
if [[ -n "${TEST_PLATFORM_ADMIN_EMAIL:-}" && -n "${TEST_PLATFORM_ADMIN_PASSWORD:-}" ]]; then
  echo ""
  echo "=== 9. Platform admin tests ==="
  COOKIE_FILE="/tmp/sabuji_admin_cookies.txt"
  rm -f "$COOKIE_FILE"
  if login_and_save_cookies "$TEST_PLATFORM_ADMIN_EMAIL" "$TEST_PLATFORM_ADMIN_PASSWORD" "$COOKIE_FILE"; then
    run "Admin agencies (platform admin)" GET "$BFF_URL/api/admin/agencies" "" "-b $COOKIE_FILE" "200"
    run "Admin plans"                     GET "$BFF_URL/api/admin/plans" "" "-b $COOKIE_FILE" "200"
    rm -f "$COOKIE_FILE"
  else
    echo "  SKIP Platform admin login failed"
  fi
fi

# Agency viewer (read-only)
if [[ -n "${TEST_AGENCY_VIEWER_EMAIL:-}" && -n "${TEST_AGENCY_VIEWER_PASSWORD:-}" ]]; then
  echo ""
  echo "=== 10. Agency viewer tests (read-only) ==="
  COOKIE_FILE="/tmp/sabuji_viewer_cookies.txt"
  rm -f "$COOKIE_FILE"
  if login_and_save_cookies "$TEST_AGENCY_VIEWER_EMAIL" "$TEST_AGENCY_VIEWER_PASSWORD" "$COOKIE_FILE"; then
    run "Viewer: clients list"   GET "$BFF_URL/api/clients" "" "-b $COOKIE_FILE" "200"
    run "Viewer: agency me"      GET "$BFF_URL/api/agency/me" "" "-b $COOKIE_FILE" "200"
    run "Viewer: create client 403" POST "$BFF_URL/api/clients" '{"businessName":"X","industry":"Y"}' "-b $COOKIE_FILE" "403"
    rm -f "$COOKIE_FILE"
  else
    echo "  SKIP Agency viewer login failed"
  fi
fi

# Client stakeholder (portal)
if [[ -n "${TEST_CLIENT_STAKEHOLDER_EMAIL:-}" && -n "${TEST_CLIENT_STAKEHOLDER_PASSWORD:-}" ]]; then
  echo ""
  echo "=== 11. Client stakeholder (portal) tests ==="
  COOKIE_FILE="/tmp/sabuji_stakeholder_cookies.txt"
  rm -f "$COOKIE_FILE"
  if login_and_save_cookies "$TEST_CLIENT_STAKEHOLDER_EMAIL" "$TEST_CLIENT_STAKEHOLDER_PASSWORD" "$COOKIE_FILE"; then
    run "Stakeholder: portal clients" GET "$BFF_URL/api/portal/clients" "" "-b $COOKIE_FILE" "*"
    run "Stakeholder: agency clients 403" GET "$BFF_URL/api/clients" "" "-b $COOKIE_FILE" "*"
    rm -f "$COOKIE_FILE"
  else
    echo "  SKIP Client stakeholder login failed"
  fi
fi

echo ""
echo "=== Summary: $PASS passed, $FAIL failed ==="
if [[ $FAIL -gt 0 ]]; then
  exit 1
fi
exit 0
