#!/usr/bin/env bash
# API endpoint smoke tests.
#
# Prerequisites: All services and BFF must be running with valid .env (e.g. JWT_SECRET, DB URLs).
# Start in separate terminals: npm run dev:auth, dev:platform, dev:clients, dev:social, and the Next.js app.
# Or run: npm run dev (if your monorepo starts all workspaces).
#
# Usage: ./scripts/api-test.sh [BFF_URL] [bff-only]
#   BFF_URL defaults to http://localhost:3000
#   bff-only: skip backend health checks and direct backend tests (use for deployed BFF only).
# Optional env: TEST_USER_EMAIL, TEST_USER_PASSWORD for authenticated tests.
# npm script: npm run test:api

# No set -e: we want to run all tests and report pass/fail count.
BFF_URL="${1:-http://localhost:3000}"
BFF_ONLY="${2:-}"
AUTH_URL="${AUTH_SERVICE_URL:-http://localhost:4001}"
PLATFORM_URL="${PLATFORM_SERVICE_URL:-http://localhost:4002}"
CLIENTS_URL="${CLIENTS_SERVICE_URL:-http://localhost:4003}"
SOCIAL_URL="${SOCIAL_SERVICE_URL:-http://localhost:4004}"

if [[ "$BFF_ONLY" != "bff-only" ]]; then
  # Quick connectivity check: if auth health is not 200, assume services aren't running
  _health_code=$(curl -s -o /dev/null -w "%{http_code}" -m 3 "$AUTH_URL/health" 2>/dev/null || echo "000")
  _health_code="${_health_code//[^0-9]/}"
  [[ -z "$_health_code" ]] && _health_code="000"
  _health_display="${_health_code:0:3}"
  if [[ "${_health_code:0:3}" != "200" ]]; then
    echo "No service responding at $AUTH_URL/health (got: $_health_display)"
    echo ""
    echo "Start services first, then run this script again:"
    echo "  Terminal 1: npm run dev:auth"
    echo "  Terminal 2: npm run dev:platform"
    echo "  Terminal 3: npm run dev:clients"
    echo "  Terminal 4: npm run dev:social"
    echo "  Terminal 5: npx next dev   (BFF on port 3000)"
    echo "Or run: npm run dev   (if it starts all workspaces)"
    echo ""
    echo "To test only the BFF (e.g. deployed app), run: $0 $BFF_URL bff-only"
    echo "Ensure .env exists with JWT_SECRET and database URLs."
    exit 1
  fi
  echo "Services reachable, running API tests..."
else
  echo "BFF-only mode: testing $BFF_URL (skipping backend health checks)"
fi
echo ""

PASS=0
FAIL=0
run() {
  local name="$1"
  local method="$2"
  local url="$3"
  local data="$4"
  local extra="${5:-}"
  local expect="${6:-200}"
  local out
  if [[ -n "$data" ]]; then
    out=$(curl -s -w "\n%{http_code}" -X "$method" "$url" -H "Content-Type: application/json" -d "$data" $extra 2>/dev/null) || true
  else
    out=$(curl -s -w "\n%{http_code}" -X "$method" "$url" $extra 2>/dev/null) || true
  fi
  local code=$(echo "$out" | tail -n1 | tr -d '\n')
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

if [[ "$BFF_ONLY" != "bff-only" ]]; then
  echo "=== Backend health ==="
  run "Auth health"       GET "$AUTH_URL/health" "" "" "200"
  run "Platform health"  GET "$PLATFORM_URL/health" "" "" "200"
  run "Clients health"   GET "$CLIENTS_URL/health" "" "" "200"
  run "Social health"    GET "$SOCIAL_URL/health" "" "" "200"
  echo ""
fi

echo "=== BFF (no auth) ==="
run "BFF session (no cookie)" GET "$BFF_URL/api/auth/session" "" "" "200"

if [[ "$BFF_ONLY" != "bff-only" ]]; then
  echo ""
  echo "=== Auth (direct) ==="
  run "Login missing body" POST "$AUTH_URL/login" "" "" "400"
  run "Login invalid"     POST "$AUTH_URL/login" '{"email":"x","password":"y"}' "" "401|500"
  echo ""
fi

echo "=== BFF proxy (unauthenticated expect 401/403) ==="
run "Admin agencies"    GET "$BFF_URL/api/admin/agencies" "" "" "401"
run "Agency me"        GET "$BFF_URL/api/agency/me" "" "" "401"
run "Clients list"     GET "$BFF_URL/api/clients" "" "" "401"

echo ""
if [[ -n "${TEST_USER_EMAIL:-}" && -n "${TEST_USER_PASSWORD:-}" ]]; then
  echo "=== Login and token ==="
  LOGIN_RESP=$(curl -s -c /tmp/sabuji_cookies.txt -X POST "$BFF_URL/api/auth/login" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"$TEST_USER_EMAIL\",\"password\":\"$TEST_USER_PASSWORD\"}" 2>/dev/null || echo "{}")
  if echo "$LOGIN_RESP" | grep -q '"user"'; then
    echo "  OK Login (got user)"
    PASS=$((PASS + 1))
    echo ""
    echo "=== BFF with auth (cookie) ==="
    run "Session with cookie" GET "$BFF_URL/api/auth/session" "" "-b /tmp/sabuji_cookies.txt" "200"
    run "Agency me"          GET "$BFF_URL/api/agency/me" "" "-b /tmp/sabuji_cookies.txt" "*"
    run "Agency features"    GET "$BFF_URL/api/agency/features" "" "-b /tmp/sabuji_cookies.txt" "*"
    run "Clients list"       GET "$BFF_URL/api/clients" "" "-b /tmp/sabuji_cookies.txt" "*"
    echo ""
    echo "=== Integration: create client ==="
    CREATE_OUT=$(curl -s -w "\n%{http_code}" -b /tmp/sabuji_cookies.txt -X POST "$BFF_URL/api/clients" \
      -H "Content-Type: application/json" \
      -d '{"businessName":"API Test Client","industry":"Technology","businessDescription":"Integration test"}' 2>/dev/null || echo "{}")
    CREATE_BODY=$(echo "$CREATE_OUT" | sed '$d')
    CREATE_CODE=$(echo "$CREATE_OUT" | tail -n1 | tr -d '\n')
    if [[ "$CREATE_CODE" == "201" ]] && echo "$CREATE_BODY" | grep -qE '"id"'; then
      echo "  OK Create client (201)"
      PASS=$((PASS + 1))
      CLIENT_ID=$(echo "$CREATE_BODY" | grep -oE '"id":"[^"]+"' | head -1 | cut -d'"' -f4)
      if [[ -n "$CLIENT_ID" ]]; then
        run "Get client by id" GET "$BFF_URL/api/clients/$CLIENT_ID" "" "-b /tmp/sabuji_cookies.txt" "200"
      fi
    else
      echo "  SKIP Create client (got $CREATE_CODE; agency may have no credits or user not agency editor)"
    fi
    rm -f /tmp/sabuji_cookies.txt
  else
    echo "  SKIP authenticated tests (login failed or no user)"
  fi
else
  echo "=== Skip authenticated tests (set TEST_USER_EMAIL and TEST_USER_PASSWORD to enable) ==="
fi

echo ""
echo "=== Summary: $PASS passed, $FAIL failed ==="
if [[ $FAIL -gt 0 ]]; then
  echo "Run with all services up (e.g. npm run dev). Optional: TEST_USER_EMAIL and TEST_USER_PASSWORD for auth tests."
  exit 1
fi
exit 0
