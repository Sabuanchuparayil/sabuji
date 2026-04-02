#!/usr/bin/env bash
# Comprehensive API test for Sabuji — all endpoints + new Batch 1-4 features
set -euo pipefail

AUTH_URL="${AUTH_URL:-http://localhost:4001}"
PLATFORM_URL="${PLATFORM_URL:-http://localhost:4002}"
CLIENTS_URL="${CLIENTS_URL:-http://localhost:4003}"
SOCIAL_URL="${SOCIAL_URL:-http://localhost:4004}"
if [[ -z "${TEST_EMAIL:-}" || -z "${TEST_PASSWORD:-}" ]]; then
  echo "Set TEST_EMAIL and TEST_PASSWORD (no defaults)."
  exit 1
fi

PASS=0
FAIL=0
SKIP=0
TOKEN=""
CLIENT_ID=""

C_GREEN="\033[32m"
C_RED="\033[31m"
C_YELLOW="\033[33m"
C_BLUE="\033[34m"
C_RESET="\033[0m"

test_endpoint() {
  local name="$1" method="$2" url="$3" data="${4:-}" auth="${5:-}" expect="${6:-200}"
  local curl_args=(-s -o /tmp/curl-test-out.txt -w '%{http_code}' -X "$method" "$url" --connect-timeout 5 --max-time 30)
  [[ -n "$data" ]] && curl_args+=(-H "Content-Type: application/json" -d "$data")
  [[ -n "$auth" ]] && curl_args+=(-H "Authorization: Bearer $auth")
  local code
  code=$(curl "${curl_args[@]}" 2>/dev/null) || code="000"
  local body=""
  [[ -f /tmp/curl-test-out.txt ]] && body=$(head -c 300 /tmp/curl-test-out.txt 2>/dev/null || echo "")

  IFS=',' read -ra expected_list <<< "$expect"
  local matched=false
  for ec in "${expected_list[@]}"; do
    if [[ "$code" == "$ec" ]]; then matched=true; break; fi
  done

  if $matched; then
    echo -e "  ${C_GREEN}PASS${C_RESET} $name (HTTP $code)"
    PASS=$((PASS + 1))
  else
    echo -e "  ${C_RED}FAIL${C_RESET} $name (expected $expect, got $code)"
    [[ -n "$body" ]] && echo "       Response: ${body:0:150}"
    FAIL=$((FAIL + 1))
  fi
  return 0
}

get_json_field() {
  local field="$1" file="${2:-/tmp/curl-test-out.txt}"
  sed -n "s/.*\"$field\":\"\([^\"]*\)\".*/\1/p" "$file" | head -1
}

echo -e "${C_BLUE}============================================${C_RESET}"
echo -e "${C_BLUE}    Sabuji Comprehensive API Tests${C_RESET}"
echo -e "${C_BLUE}============================================${C_RESET}"
echo ""
echo "Auth: $AUTH_URL | Platform: $PLATFORM_URL"
echo "Clients: $CLIENTS_URL | Social: $SOCIAL_URL"
echo ""

# ─── SECTION 1: Health Checks ───
echo -e "${C_BLUE}─── 1. Health Checks ───${C_RESET}"
test_endpoint "auth /health" GET "$AUTH_URL/health"
test_endpoint "platform /health" GET "$PLATFORM_URL/health"
test_endpoint "clients /health" GET "$CLIENTS_URL/health"
test_endpoint "social /health" GET "$SOCIAL_URL/health"

echo ""
echo "  Clients AI config:"
CLIENTS_HEALTH=$(curl -s "$CLIENTS_URL/health" 2>/dev/null || echo "{}")
if echo "$CLIENTS_HEALTH" | grep -q '"aiConfigured":true'; then
  echo -e "  ${C_GREEN}INFO${C_RESET} AI configured (CLAUDE_API_KEY set)"
else
  echo -e "  ${C_YELLOW}WARN${C_RESET} AI NOT configured (CLAUDE_API_KEY missing — AI features will return 503)"
fi
echo ""

# ─── SECTION 2: Public Endpoints ───
echo -e "${C_BLUE}─── 2. Public Endpoints ───${C_RESET}"
test_endpoint "platform GET /plans" GET "$PLATFORM_URL/plans"
test_endpoint "auth POST /login (empty body)" POST "$AUTH_URL/login" '{}' "" "400"
test_endpoint "auth POST /login (bad creds)" POST "$AUTH_URL/login" '{"email":"nobody@x.com","password":"wrong"}' "" "401"
test_endpoint "clients no-auth" GET "$CLIENTS_URL/clients" "" "" "401,403"
echo ""

# ─── SECTION 3: Authentication ───
echo -e "${C_BLUE}─── 3. Authentication ───${C_RESET}"
LOGIN_RESP=$(curl -s -X POST "$AUTH_URL/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$TEST_EMAIL\",\"password\":\"$TEST_PASSWORD\"}" 2>/dev/null || echo "{}")

if echo "$LOGIN_RESP" | grep -q '"token"'; then
  TOKEN=$(echo "$LOGIN_RESP" | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')
  echo -e "  ${C_GREEN}PASS${C_RESET} login ($TEST_EMAIL — token obtained)"
  PASS=$((PASS + 1))
else
  echo -e "  ${C_RED}FAIL${C_RESET} login (no token — need to seed user first)"
  echo "       Response: ${LOGIN_RESP:0:150}"
  FAIL=$((FAIL + 1))
fi

# Try signup if login failed
if [[ -z "$TOKEN" ]]; then
  echo "  Attempting signup..."
  SIGNUP_RESP=$(curl -s -X POST "$AUTH_URL/signup" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"$TEST_EMAIL\",\"password\":\"$TEST_PASSWORD\",\"name\":\"Test Admin\"}" 2>/dev/null || echo "{}")
  if echo "$SIGNUP_RESP" | grep -q '"token"'; then
    TOKEN=$(echo "$SIGNUP_RESP" | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')
    echo -e "  ${C_GREEN}PASS${C_RESET} signup + auto-login (token obtained)"
    PASS=$((PASS + 1))
  elif echo "$SIGNUP_RESP" | grep -q '"id"'; then
    echo -e "  ${C_GREEN}PASS${C_RESET} signup succeeded — trying login again"
    PASS=$((PASS + 1))
    LOGIN_RESP=$(curl -s -X POST "$AUTH_URL/login" \
      -H "Content-Type: application/json" \
      -d "{\"email\":\"$TEST_EMAIL\",\"password\":\"$TEST_PASSWORD\"}" 2>/dev/null || echo "{}")
    TOKEN=$(echo "$LOGIN_RESP" | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')
    if [[ -n "$TOKEN" ]]; then
      echo -e "  ${C_GREEN}PASS${C_RESET} login after signup (token obtained)"
      PASS=$((PASS + 1))
    fi
  else
    echo -e "  ${C_YELLOW}SKIP${C_RESET} signup also failed: ${SIGNUP_RESP:0:120}"
    SKIP=$((SKIP + 1))
  fi
fi
echo ""

if [[ -z "$TOKEN" ]]; then
  echo -e "${C_YELLOW}No token obtained — skipping protected endpoint tests.${C_RESET}"
  echo "  Run: TEST_EMAIL=your@email TEST_PASSWORD=pass ./scripts/comprehensive-test.sh"
  echo ""
  echo -e "${C_BLUE}─── Summary ───${C_RESET}"
  echo -e "  ${C_GREEN}$PASS passed${C_RESET}, ${C_RED}$FAIL failed${C_RESET}, ${C_YELLOW}$SKIP skipped${C_RESET}"
  exit 1
fi

# ─── SECTION 4: Session / Profile ───
echo -e "${C_BLUE}─── 4. Session & Profile ───${C_RESET}"
test_endpoint "auth GET /me (profile)" GET "$AUTH_URL/me" "" "$TOKEN" "200"
echo ""

# ─── SECTION 5: Platform Service ───
echo -e "${C_BLUE}─── 5. Platform Service ───${C_RESET}"
test_endpoint "platform GET /agency/usage" GET "$PLATFORM_URL/agency/usage" "" "$TOKEN" "200,404"
test_endpoint "platform GET /plans" GET "$PLATFORM_URL/plans"
echo ""

# ─── SECTION 5b: Agency Setup ───
echo -e "${C_BLUE}─── 5b. Agency Setup ───${C_RESET}"
AGENCY_DATA="{\"name\":\"Test Agency\",\"slug\":\"test-agency-$(date +%s)\",\"adminEmail\":\"$TEST_EMAIL\",\"adminName\":\"Test Admin\",\"adminPassword\":\"$TEST_PASSWORD\"}"
test_endpoint "POST /admin/agencies (create)" POST "$PLATFORM_URL/admin/agencies" "$AGENCY_DATA" "$TOKEN" "200,201,400"
AGENCY_ID=$(get_json_field "id")
if [[ -n "$AGENCY_ID" ]]; then
  echo -e "  ${C_GREEN}INFO${C_RESET} Agency created: $AGENCY_ID"
  # Assign admin user to this agency via auth service internal
  curl -s -X POST "$AUTH_URL/internal/users/assign-agency" \
    -H "Content-Type: application/json" \
    -H "x-internal-token: $(echo $INTERNAL_SERVICE_TOKEN)" \
    -d "{\"userId\":\"$(get_json_field 'adminUserId')\",\"agencyId\":\"$AGENCY_ID\"}" 2>/dev/null > /dev/null || true
fi
echo ""

# ─── SECTION 6: Client CRUD ───
echo -e "${C_BLUE}─── 6. Client CRUD (new onboarding) ───${C_RESET}"

# Re-login to get updated token with agencyId
LOGIN_RESP2=$(curl -s -X POST "$AUTH_URL/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$TEST_EMAIL\",\"password\":\"$TEST_PASSWORD\"}" 2>/dev/null || echo "{}")
if echo "$LOGIN_RESP2" | grep -q '"token"'; then
  TOKEN=$(echo "$LOGIN_RESP2" | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')
fi

# Create client (free — no credits)
CREATE_DATA='{"businessName":"Test Brand Corp","industry":"Technology","businessDescription":"A test technology company","websiteUrl":"https://httpbin.org","businessLocation":"Mumbai, India","contactName":"Test User","contactEmail":"test@example.com","legalName":"Test Corp Pvt Ltd","socialHandles":[{"platform":"instagram","handle":"testbrand","profileUrl":""},{"platform":"twitter","handle":"testbrand_x","profileUrl":""}]}'
test_endpoint "POST /clients (create - free)" POST "$CLIENTS_URL/clients" "$CREATE_DATA" "$TOKEN" "201,402,403"
CLIENT_ID=$(get_json_field "id")
if [[ -n "$CLIENT_ID" ]]; then
  echo -e "  ${C_GREEN}INFO${C_RESET} Created client: $CLIENT_ID"
else
  echo -e "  ${C_YELLOW}WARN${C_RESET} Could not extract client ID (may need agency setup)"
  # Try to get first existing client
  curl -s -o /tmp/curl-test-out.txt -H "Authorization: Bearer $TOKEN" "$CLIENTS_URL/clients" 2>/dev/null || true
  CLIENT_ID=$(get_json_field "id")
  [[ -n "$CLIENT_ID" ]] && echo -e "  ${C_BLUE}INFO${C_RESET} Using existing client: $CLIENT_ID"
fi

if [[ -n "$CLIENT_ID" ]]; then
  test_endpoint "GET /clients (list)" GET "$CLIENTS_URL/clients" "" "$TOKEN" "200"
  test_endpoint "GET /clients/$CLIENT_ID" GET "$CLIENTS_URL/clients/$CLIENT_ID" "" "$TOKEN" "200"

  # PATCH client
  test_endpoint "PATCH /clients/$CLIENT_ID" PATCH "$CLIENTS_URL/clients/$CLIENT_ID" \
    '{"businessDescription":"Updated description for testing","contactEmail":"updated@example.com"}' \
    "$TOKEN" "200"
  echo ""

  # ─── SECTION 7: Pulse Check (new) ───
  echo -e "${C_BLUE}─── 7. Pulse Check ───${C_RESET}"
  test_endpoint "POST /clients/$CLIENT_ID/pulse (run scan)" POST "$CLIENTS_URL/clients/$CLIENT_ID/pulse" '{}' "$TOKEN" "200"
  PULSE_SCORE=$(get_json_field "presenceScore")
  if [[ -n "$PULSE_SCORE" ]]; then
    echo -e "  ${C_GREEN}INFO${C_RESET} Presence Score: $PULSE_SCORE"
  fi
  test_endpoint "GET /clients/$CLIENT_ID/pulse (get data)" GET "$CLIENTS_URL/clients/$CLIENT_ID/pulse" "" "$TOKEN" "200"
  echo ""

  # ─── SECTION 8: Brand Voice DNA (new) ───
  echo -e "${C_BLUE}─── 8. Brand Voice DNA ───${C_RESET}"
  test_endpoint "GET /clients/$CLIENT_ID/brand-voice" GET "$CLIENTS_URL/clients/$CLIENT_ID/brand-voice" "" "$TOKEN" "200"
  test_endpoint "POST /clients/$CLIENT_ID/brand-voice (generate)" POST "$CLIENTS_URL/clients/$CLIENT_ID/brand-voice" '{}' "$TOKEN" "200,503"
  echo ""

  # ─── SECTION 9: Intelligence Brief (new) ───
  echo -e "${C_BLUE}─── 9. Intelligence Brief ───${C_RESET}"
  test_endpoint "GET /clients/$CLIENT_ID/intelligence" GET "$CLIENTS_URL/clients/$CLIENT_ID/intelligence" "" "$TOKEN" "200"
  test_endpoint "POST /clients/$CLIENT_ID/intelligence (generate)" POST "$CLIENTS_URL/clients/$CLIENT_ID/intelligence" '{}' "$TOKEN" "200,503"
  echo ""

  # ─── SECTION 10: Strategy ───
  echo -e "${C_BLUE}─── 10. Strategy ───${C_RESET}"
  test_endpoint "GET /clients/$CLIENT_ID/strategy" GET "$CLIENTS_URL/clients/$CLIENT_ID/strategy" "" "$TOKEN" "200,404,403"
  test_endpoint "POST /clients/$CLIENT_ID/strategy (generate)" POST "$CLIENTS_URL/clients/$CLIENT_ID/strategy" '{}' "$TOKEN" "201,200,402,503"
  echo ""

  # ─── SECTION 11: Content & Creatives ───
  echo -e "${C_BLUE}─── 11. Content & Creatives ───${C_RESET}"
  test_endpoint "GET /clients/$CLIENT_ID/content" GET "$CLIENTS_URL/clients/$CLIENT_ID/content" "" "$TOKEN" "200"
  test_endpoint "GET /clients/$CLIENT_ID/creatives" GET "$CLIENTS_URL/clients/$CLIENT_ID/creatives" "" "$TOKEN" "200"
  test_endpoint "GET /clients/$CLIENT_ID/brand-assets" GET "$CLIENTS_URL/clients/$CLIENT_ID/brand-assets" "" "$TOKEN" "200"
  echo ""

  # ─── SECTION 12: Social Handles & Analysis ───
  echo -e "${C_BLUE}─── 12. Social Handles & Analysis ───${C_RESET}"
  test_endpoint "GET /clients/$CLIENT_ID/analysis" GET "$CLIENTS_URL/clients/$CLIENT_ID/analysis" "" "$TOKEN" "200"
  echo ""

  # ─── SECTION 13: Discovery ───
  echo -e "${C_BLUE}─── 13. Discovery ───${C_RESET}"
  test_endpoint "POST /clients/$CLIENT_ID/discovery/follow-ups" POST "$CLIENTS_URL/clients/$CLIENT_ID/discovery/follow-ups" \
    '{"lastKey":"industry","lastValue":"Technology","businessProfile":{"businessName":"Test"}}' \
    "$TOKEN" "200,503"
  echo ""

  # ─── SECTION 14: Stakeholders & Approvals ───
  echo -e "${C_BLUE}─── 14. Stakeholders & Approvals ───${C_RESET}"
  test_endpoint "GET /clients/$CLIENT_ID/stakeholders" GET "$CLIENTS_URL/clients/$CLIENT_ID/stakeholders" "" "$TOKEN" "200"
  test_endpoint "GET /clients/$CLIENT_ID/approvals" GET "$CLIENTS_URL/clients/$CLIENT_ID/approvals" "" "$TOKEN" "200"
  test_endpoint "GET /clients/$CLIENT_ID/shares" GET "$CLIENTS_URL/clients/$CLIENT_ID/shares" "" "$TOKEN" "200"
  echo ""

  # ─── SECTION 15: Metrics ───
  echo -e "${C_BLUE}─── 15. Metrics ───${C_RESET}"
  test_endpoint "GET /clients/$CLIENT_ID/metrics" GET "$CLIENTS_URL/clients/$CLIENT_ID/metrics" "" "$TOKEN" "200"
  echo ""

else
  echo -e "${C_YELLOW}  SKIP all client-specific tests (no client ID)${C_RESET}"
  SKIP=$((SKIP + 10))
fi

# ─── SECTION 16: Social Service ───
echo -e "${C_BLUE}─── 16. Social Service ───${C_RESET}"
test_endpoint "social GET /connections" GET "$SOCIAL_URL/connections" "" "$TOKEN" "200"
echo ""

# ─── SECTION 17: Verify Pulse data in client GET ───
if [[ -n "$CLIENT_ID" ]]; then
  echo -e "${C_BLUE}─── 17. Verify Client includes Pulse data ───${C_RESET}"
  curl -s -o /tmp/curl-test-verify.txt -H "Authorization: Bearer $TOKEN" "$CLIENTS_URL/clients/$CLIENT_ID" 2>/dev/null || true
  VERIFY_BODY=$(cat /tmp/curl-test-verify.txt 2>/dev/null || echo "{}")

  check_field() {
    local field="$1"
    if echo "$VERIFY_BODY" | grep -q "\"$field\""; then
      echo -e "  ${C_GREEN}OK${C_RESET} Client has field: $field"
    else
      echo -e "  ${C_RED}MISSING${C_RESET} Client missing field: $field"
      FAIL=$((FAIL + 1))
    fi
  }

  check_field "presenceScore"
  check_field "onboardingStatus"
  check_field "socialHandles"
  check_field "insights"
  check_field "siteAnalyses"
  check_field "contactName"
  echo ""
fi

# ─── Summary ───
echo -e "${C_BLUE}============================================${C_RESET}"
echo -e "${C_BLUE}    Test Summary${C_RESET}"
echo -e "${C_BLUE}============================================${C_RESET}"
echo -e "  ${C_GREEN}$PASS passed${C_RESET}"
echo -e "  ${C_RED}$FAIL failed${C_RESET}"
echo -e "  ${C_YELLOW}$SKIP skipped${C_RESET}"
echo ""

if [[ $FAIL -gt 0 ]]; then
  echo -e "${C_RED}Some tests failed. Check output above.${C_RESET}"
  exit 1
else
  echo -e "${C_GREEN}All tests passed!${C_RESET}"
  exit 0
fi
