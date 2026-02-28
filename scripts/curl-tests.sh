#!/usr/bin/env bash
# Curl tests for Sabuji backend services (auth, platform, clients, social).
#
# Usage:
#   Local (default): ./scripts/curl-tests.sh
#   Railway: set AUTH_URL, PLATFORM_URL, CLIENTS_URL, SOCIAL_URL then run:
#     AUTH_URL=https://auth-service-xxx.up.railway.app \
#     PLATFORM_URL=https://platform-service-xxx.up.railway.app \
#     CLIENTS_URL=https://clients-service-xxx.up.railway.app \
#     SOCIAL_URL=https://social-service-xxx.up.railway.app \
#     ./scripts/curl-tests.sh
#
#   With login (for protected endpoints): set TEST_EMAIL and TEST_PASSWORD:
#     TEST_EMAIL=admin@sabuji.com TEST_PASSWORD=Admin@1234 ./scripts/curl-tests.sh
#
#   Skip auth-dependent tests: SKIP_AUTH=1 ./scripts/curl-tests.sh

set -e
# Don't exit on failure in run/run_any so we get full summary
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR/.."

AUTH_URL="${AUTH_URL:-http://localhost:4001}"
PLATFORM_URL="${PLATFORM_URL:-http://localhost:4002}"
CLIENTS_URL="${CLIENTS_URL:-http://localhost:4003}"
SOCIAL_URL="${SOCIAL_URL:-http://localhost:4004}"

PASS=0
FAIL=0
TOKEN=""

run() {
  local name="$1"
  local method="${2:-GET}"
  local url="$3"
  local data="$4"
  local auth_header="${5:-}"
  local expect_status="${6:-200}"
  local curl_cmd="curl -s -o /tmp/curl-out.txt -w '%{http_code}' -X $method '$url'"
  [[ -n "$data" ]] && curl_cmd="$curl_cmd -H 'Content-Type: application/json' -d '$data'"
  [[ -n "$auth_header" ]] && curl_cmd="$curl_cmd -H '$auth_header'"
  local code
  code=$(eval "$curl_cmd" 2>/dev/null) || code="000"
  if [[ "$code" == "$expect_status" ]]; then
    echo "  PASS $name (HTTP $code)"
    PASS=$((PASS + 1))
    return 0
  fi
  echo "  FAIL $name (expected $expect_status, got $code)"
  [[ -f /tmp/curl-out.txt ]] && head -c 200 /tmp/curl-out.txt | tr '\n' ' ' && echo ""
  FAIL=$((FAIL + 1))
  return 1
}

run_any() {
  local name="$1"
  local method="${2:-GET}"
  local url="$3"
  local data="$4"
  local auth_header="${5:-}"
  local codes="${6:-200,201}"
  local curl_cmd="curl -s -o /tmp/curl-out.txt -w '%{http_code}' -X $method '$url'"
  [[ -n "$data" ]] && curl_cmd="$curl_cmd -H 'Content-Type: application/json' -d '$data'"
  [[ -n "$auth_header" ]] && curl_cmd="$curl_cmd -H '$auth_header'"
  local code
  code=$(eval "$curl_cmd" 2>/dev/null) || code="000"
  if [[ ",$codes," == *",$code,"* ]]; then
    echo "  PASS $name (HTTP $code)"
    PASS=$((PASS + 1))
    return 0
  fi
  echo "  FAIL $name (expected one of [$codes], got $code)"
  [[ -f /tmp/curl-out.txt ]] && head -c 200 /tmp/curl-out.txt | tr '\n' ' ' && echo ""
  FAIL=$((FAIL + 1))
  return 1
}

echo "=== Sabuji API curl tests ==="
echo "Auth: $AUTH_URL | Platform: $PLATFORM_URL | Clients: $CLIENTS_URL | Social: $SOCIAL_URL"
echo ""

echo "--- Health ---"
run "auth /health"    GET "$AUTH_URL/health" || true
run "platform /health" GET "$PLATFORM_URL/health" || true
run "clients /health" GET "$CLIENTS_URL/health" || true
run "social /health"  GET "$SOCIAL_URL/health" || true
# API config check (clients-service AI)
CLIENTS_HEALTH=$(curl -s "$CLIENTS_URL/health" 2>/dev/null || echo "{}")
if echo "$CLIENTS_HEALTH" | grep -q '"aiConfigured":true'; then
  echo "  INFO clients-service: AI configured (CLAUDE_API_KEY set)"
elif echo "$CLIENTS_HEALTH" | grep -q '"aiConfigured"'; then
  echo "  WARN clients-service: AI NOT configured — set CLAUDE_API_KEY for discovery/strategy"
fi
echo ""

echo "--- Public endpoints ---"
run "platform GET /plans" GET "$PLATFORM_URL/plans" || true
run "auth POST /login (bad body)" POST "$AUTH_URL/login" '{}' "" 400 || true
echo ""

if [[ -z "$SKIP_AUTH" && -n "$TEST_EMAIL" && -n "$TEST_PASSWORD" ]]; then
  echo "--- Login ---"
  LOGIN_RESP=$(curl -s -X POST "$AUTH_URL/login" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"$TEST_EMAIL\",\"password\":\"$TEST_PASSWORD\"}" 2>/dev/null || echo "{}")
  if echo "$LOGIN_RESP" | grep -q '"token"'; then
    TOKEN=$(echo "$LOGIN_RESP" | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')
    echo "  PASS login (token obtained)"
    ((PASS++)) || true
  else
    echo "  FAIL login (no token in response; check TEST_EMAIL/TEST_PASSWORD and auth DB)"
    echo "  Response: ${LOGIN_RESP:0:150}"
    ((FAIL++)) || true
  fi
  echo ""
fi

if [[ -n "$TOKEN" ]]; then
  AUTH_H="Authorization: Bearer $TOKEN"
  echo "--- Protected: Platform ---"
  run_any "platform GET /agency/usage" GET "$PLATFORM_URL/agency/usage" "" "$AUTH_H" "200" || true
  echo ""

  echo "--- Protected: Clients ---"
  run_any "clients GET /clients" GET "$CLIENTS_URL/clients" "" "$AUTH_H" "200" || true
  echo ""

  echo "--- Protected: Social ---"
  run_any "social GET /connections" GET "$SOCIAL_URL/connections" "" "$AUTH_H" "200" || true
  echo ""

  # Discovery follow-ups: need a clientId; use first client from list or skip
  CLIENT_ID=""
  if [[ -f /tmp/curl-out.txt ]]; then
    CLIENT_ID=$(sed -n 's/.*"id":"\(c[a-z0-9]\{24,\}\)".*/\1/p' /tmp/curl-out.txt | head -1)
  fi
  if [[ -n "$CLIENT_ID" ]]; then
    echo "--- Discovery (client $CLIENT_ID) ---"
    run_any "discovery POST follow-ups" POST "$CLIENTS_URL/clients/$CLIENT_ID/discovery/follow-ups" \
      '{"lastKey":"industry","lastValue":"Tech","businessProfile":{}}' \
      "$AUTH_H" "200,503" || true
    echo ""

    echo "--- Strategy (client $CLIENT_ID) ---"
    run_any "strategy GET" GET "$CLIENTS_URL/clients/$CLIENT_ID/strategy" "" "$AUTH_H" "200,404,503" || true
  else
    echo "--- Discovery / Strategy skipped (no client id; list clients first with valid user) ---"
  fi
else
  echo "--- Protected endpoints skipped (set TEST_EMAIL and TEST_PASSWORD to test) ---"
fi

echo ""
echo "--- Summary: $PASS passed, $FAIL failed ---"
if [[ $FAIL -gt 0 ]]; then
  exit 1
fi
exit 0
