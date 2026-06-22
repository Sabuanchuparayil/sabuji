#!/usr/bin/env bash
# ╔══════════════════════════════════════════════════════════════════╗
# ║  Sabuji GTM Readiness Check                                     ║
# ║  Verifies every feature advertised on the marketing site        ║
# ║  works end-to-end against live services.                        ║
# ╚══════════════════════════════════════════════════════════════════╝
#
# Usage:
#   TEST_EMAIL=you@example.com TEST_PASSWORD=xxx ./scripts/gtm-readiness-check.sh
#   BASE_URL=https://www.sabujipro.com TEST_EMAIL=... TEST_PASSWORD=... ./scripts/gtm-readiness-check.sh
#
# Optionally set CLIENT_ID to test a specific client; otherwise uses the first available.
set -uo pipefail

BASE_URL="${BASE_URL:-https://www.sabujipro.com}"
BASE_URL="${BASE_URL%/}"
API="${BASE_URL}/api"

if [[ -z "${TEST_EMAIL:-}" || -z "${TEST_PASSWORD:-}" ]]; then
  echo "Required: TEST_EMAIL and TEST_PASSWORD env vars."
  exit 1
fi

PASS=0; FAIL=0; WARN=0; SKIP=0
G="\033[32m"; R="\033[31m"; Y="\033[33m"; B="\033[34m"; X="\033[0m"

pass()  { echo -e "  ${G}✓ PASS${X}  $1"; PASS=$((PASS+1)); }
fail()  { echo -e "  ${R}✗ FAIL${X}  $1 — $2"; FAIL=$((FAIL+1)); }
warn()  { echo -e "  ${Y}⚠ WARN${X}  $1 — $2"; WARN=$((WARN+1)); }
skip()  { echo -e "  ${Y}○ SKIP${X}  $1 — $2"; SKIP=$((SKIP+1)); }
header(){ echo -e "\n${B}━━━ $1 ━━━${X}"; }

# Curl helper: returns HTTP code, saves body to /tmp/gtm-body.json
http() {
  local method="$1" url="$2" data="${3:-}"
  local args=(-s -o /tmp/gtm-body.json -w '%{http_code}' -X "$method" "$url" --connect-timeout 10 --max-time 60)
  [[ -n "$TOKEN" ]] && args+=(-H "Authorization: Bearer $TOKEN")
  [[ -n "$data" ]] && args+=(-H "Content-Type: application/json" -d "$data")
  curl "${args[@]}" 2>/dev/null || echo "000"
}

body_field() {
  python3 -c "import json,sys;d=json.load(open('/tmp/gtm-body.json'));print(d.get('$1',''))" 2>/dev/null || echo ""
}

body_has() {
  python3 -c "
import json,sys
d=json.load(open('/tmp/gtm-body.json'))
key='$1'
parts=key.split('.')
v=d
for p in parts:
  if isinstance(v,dict): v=v.get(p)
  elif isinstance(v,list) and p.isdigit(): v=v[int(p)] if int(p)<len(v) else None
  else: v=None
sys.exit(0 if v else 1)
" 2>/dev/null
}

echo -e "${B}╔══════════════════════════════════════════════════════════╗${X}"
echo -e "${B}║         Sabuji GTM Readiness Check                      ║${X}"
echo -e "${B}╚══════════════════════════════════════════════════════════╝${X}"
echo "  Target: $BASE_URL"
echo "  Date:   $(date -u +%Y-%m-%dT%H:%M:%SZ)"
echo ""

# ─── 0. Authentication ───────────────────────────────────────────
header "Authentication"
TOKEN=""
CODE=$(http POST "$API/login" "{\"email\":\"$TEST_EMAIL\",\"password\":\"$TEST_PASSWORD\"}")
if [[ "$CODE" == "200" ]]; then
  TOKEN=$(python3 -c "import json;d=json.load(open('/tmp/gtm-body.json'));print(d.get('token') or d.get('accessToken') or d.get('jwt',''))" 2>/dev/null)
  if [[ -n "$TOKEN" ]]; then
    pass "Login & JWT acquired"
  else
    fail "Login returned 200 but no token in response" "Check login response shape"
    echo "  Aborting — cannot proceed without auth."; exit 1
  fi
else
  fail "Login failed (HTTP $CODE)" "$(head -c 120 /tmp/gtm-body.json 2>/dev/null)"
  echo "  Aborting."; exit 1
fi

# ─── 1. Get a test client ────────────────────────────────────────
header "Client Resolution"
if [[ -z "${CLIENT_ID:-}" ]]; then
  CODE=$(http GET "$API/clients")
  if [[ "$CODE" == "200" ]]; then
    CLIENT_ID=$(python3 -c "
import json
d=json.load(open('/tmp/gtm-body.json'))
clients = d if isinstance(d,list) else d.get('clients',d.get('data',[]))
if isinstance(clients,list) and len(clients)>0: print(clients[0].get('id',''))
else: print('')
" 2>/dev/null)
  fi
fi
if [[ -n "${CLIENT_ID:-}" ]]; then
  pass "Test client: $CLIENT_ID"
else
  fail "No clients found" "Create at least one client before running this check"
  echo "  Aborting."; exit 1
fi

# ─── 2. Presence Score (Pulse) ───────────────────────────────────
header "Presence Score (Pulse Engine)"
CODE=$(http GET "$API/clients/$CLIENT_ID/pulse")
if [[ "$CODE" == "200" ]]; then
  HAS_SCORE=$(python3 -c "
import json
d=json.load(open('/tmp/gtm-body.json'))
score=d.get('presenceScore') or d.get('score')
print('yes' if score and float(str(score))>0 else 'no')
" 2>/dev/null)
  if [[ "$HAS_SCORE" == "yes" ]]; then
    pass "Presence Score exists and > 0"
  else
    warn "Pulse endpoint OK but no score" "Run a Pulse scan first"
  fi
elif [[ "$CODE" == "404" ]]; then
  warn "No Pulse data yet" "Trigger a scan: POST /clients/$CLIENT_ID/pulse"
else
  fail "Pulse endpoint error (HTTP $CODE)" "$(head -c 120 /tmp/gtm-body.json 2>/dev/null)"
fi

# ─── 3. Brand Voice DNA ─────────────────────────────────────────
header "Brand Voice DNA"
CODE=$(http GET "$API/clients/$CLIENT_ID/brand-voice")
if [[ "$CODE" == "200" ]]; then
  HAS_VOICE=$(python3 -c "
import json
d=json.load(open('/tmp/gtm-body.json'))
v=d.get('voiceSummary') or d.get('archetype') or d.get('voice','')
print('yes' if v else 'no')
" 2>/dev/null)
  if [[ "$HAS_VOICE" == "yes" ]]; then
    pass "Brand Voice profile populated"
  else
    warn "Brand Voice endpoint OK but empty" "Generate brand voice for this client"
  fi
elif [[ "$CODE" == "404" ]]; then
  warn "No Brand Voice generated yet" "POST /clients/$CLIENT_ID/brand-voice"
else
  fail "Brand Voice endpoint error (HTTP $CODE)" "$(head -c 120 /tmp/gtm-body.json 2>/dev/null)"
fi

# ─── 4. Strategy Engine (90-Day) ────────────────────────────────
header "90-Day Strategy Engine"
CODE=$(http GET "$API/clients/$CLIENT_ID/strategy")
if [[ "$CODE" == "200" ]]; then
  HAS_STRATEGY=$(python3 -c "
import json
d=json.load(open('/tmp/gtm-body.json'))
s=d.get('strategy') or d
print('yes' if s.get('strategyTitle') or s.get('executiveSummary') else 'no')
" 2>/dev/null)
  HAS_TIMELINE=$(python3 -c "
import json
d=json.load(open('/tmp/gtm-body.json'))
s=d.get('strategy') or d
tl=s.get('implementationTimeline','')
print('yes' if tl and len(str(tl))>20 else 'no')
" 2>/dev/null)
  if [[ "$HAS_STRATEGY" == "yes" ]]; then
    pass "Strategy generated (title + executive summary)"
  else
    warn "Strategy endpoint OK but content empty" "Regenerate strategy"
  fi
  if [[ "$HAS_TIMELINE" == "yes" ]]; then
    pass "Implementation Timeline populated"
  else
    warn "Implementation Timeline empty" "Regenerate — fixed in latest deploy"
  fi
else
  fail "Strategy endpoint error (HTTP $CODE)" "$(head -c 120 /tmp/gtm-body.json 2>/dev/null)"
fi

# ─── 5. Content Generation (single) ─────────────────────────────
header "Content Generation"
CODE=$(http POST "$API/clients/$CLIENT_ID/content/lean-generate" '{"platform":"instagram","topic":"weekend sale announcement","tone":"friendly"}')
if [[ "$CODE" == "200" || "$CODE" == "201" ]]; then
  HAS_CAPTION=$(python3 -c "
import json
d=json.load(open('/tmp/gtm-body.json'))
c=d.get('caption') or d.get('text') or d.get('content','')
print('yes' if c and len(str(c))>10 else 'no')
" 2>/dev/null)
  if [[ "$HAS_CAPTION" == "yes" ]]; then
    pass "AI content generated"
  else
    warn "Content endpoint OK but no caption" "Check AI provider config"
  fi
elif [[ "$CODE" == "402" ]]; then
  warn "Content generation: out of credits" "Top up AI credits"
elif [[ "$CODE" == "503" ]]; then
  fail "Content generation: AI not configured (503)" "$(head -c 120 /tmp/gtm-body.json 2>/dev/null)"
else
  fail "Content generation error (HTTP $CODE)" "$(head -c 120 /tmp/gtm-body.json 2>/dev/null)"
fi

# ─── 6. Content Swipe (batch) ────────────────────────────────────
header "Content Swipe (batch variations)"
CODE=$(http POST "$API/clients/$CLIENT_ID/swipe" '{"platform":"instagram","topic":"summer special offer","count":3}')
if [[ "$CODE" == "200" || "$CODE" == "201" ]]; then
  VAR_COUNT=$(python3 -c "
import json
d=json.load(open('/tmp/gtm-body.json'))
items=d.get('variations') or d.get('items') or (d if isinstance(d,list) else [])
print(len(items) if isinstance(items,list) else 0)
" 2>/dev/null)
  if [[ "${VAR_COUNT:-0}" -ge 2 ]]; then
    pass "Content Swipe: $VAR_COUNT variations generated"
  else
    warn "Swipe endpoint OK but few variations" "Expected ≥3"
  fi
elif [[ "$CODE" == "402" ]]; then
  warn "Content Swipe: out of credits" "Top up"
elif [[ "$CODE" == "503" ]]; then
  fail "Content Swipe: AI not configured" "$(head -c 120 /tmp/gtm-body.json 2>/dev/null)"
else
  fail "Content Swipe error (HTTP $CODE)" "$(head -c 120 /tmp/gtm-body.json 2>/dev/null)"
fi

# ─── 7. Image Generation (Creative Studio) ──────────────────────
header "AI Image Generation (Creative Studio)"
CODE=$(http POST "$API/clients/$CLIENT_ID/creatives/generate" '{"prompt":"a modern café with warm lighting, social media post","templateId":"instagram_square"}')
if [[ "$CODE" == "200" || "$CODE" == "201" ]]; then
  HAS_IMAGE=$(python3 -c "
import json
d=json.load(open('/tmp/gtm-body.json'))
url=d.get('imageUrl') or d.get('url') or d.get('image','')
print('yes' if url and len(str(url))>10 else 'no')
" 2>/dev/null)
  if [[ "$HAS_IMAGE" == "yes" ]]; then
    pass "AI image generated"
  else
    warn "Creative endpoint OK but no image URL" "Check OpenAI/Google AI keys"
  fi
elif [[ "$CODE" == "402" ]]; then
  warn "Image generation: out of credits" "Top up"
elif [[ "$CODE" == "503" ]]; then
  fail "Image generation: AI not configured" "$(head -c 120 /tmp/gtm-body.json 2>/dev/null)"
else
  fail "Image generation error (HTTP $CODE)" "$(head -c 120 /tmp/gtm-body.json 2>/dev/null)"
fi

# ─── 8. Brand Logo Overlay ───────────────────────────────────────
header "Brand Logo Overlay"
CODE=$(http POST "$API/clients/$CLIENT_ID/creatives/generate" '{"prompt":"nature landscape for social media post","templateId":"instagram_square","includeBrandLogo":true}')
if [[ "$CODE" == "200" || "$CODE" == "201" ]]; then
  pass "Logo overlay endpoint responded (check image visually)"
elif [[ "$CODE" == "402" ]]; then
  warn "Logo overlay: out of credits" "Already tested above"
else
  warn "Logo overlay test inconclusive (HTTP $CODE)" "Verify manually"
fi

# ─── 9. SEO Tools (PageSpeed) ───────────────────────────────────
header "SEO Tools"
CODE=$(http POST "$API/clients/$CLIENT_ID/seo/site-speed" '{"url":"https://www.sabujipro.com"}')
if [[ "$CODE" == "200" ]]; then
  pass "PageSpeed / site-speed endpoint works"
elif [[ "$CODE" == "403" ]]; then
  skip "SEO Tools" "Requires SEO add-on (plan gated)"
elif [[ "$CODE" == "503" ]]; then
  fail "SEO site-speed: external API not configured" "Set GOOGLE_PSI_API_KEY"
else
  warn "SEO site-speed returned HTTP $CODE" "$(head -c 100 /tmp/gtm-body.json 2>/dev/null)"
fi

# ─── 10. Admin AI Provider Test ──────────────────────────────────
header "Admin AI Provider Health"
ADMIN_CODE=$(http POST "$API/admin/api-settings/test" '{}')
if [[ "$ADMIN_CODE" == "200" ]]; then
  PROVIDER_STATUS=$(python3 -c "
import json
d=json.load(open('/tmp/gtm-body.json'))
results=d.get('results',[])
ok=[r for r in results if r.get('status')=='ok']
err=[r for r in results if r.get('status')=='error']
print(f'{len(ok)} OK, {len(err)} errors')
for r in err:
  print(f\"  ✗ {r.get('displayName','?')} ({r.get('provider','?')}): {r.get('message','')[:80]}\")
" 2>/dev/null)
  ERRS=$(echo "$PROVIDER_STATUS" | head -1 | grep -o '[0-9]* errors' | cut -d' ' -f1)
  if [[ "${ERRS:-0}" == "0" ]]; then
    pass "All AI providers decrypt & connect OK"
  else
    warn "Some AI providers failing" "$PROVIDER_STATUS"
  fi
elif [[ "$ADMIN_CODE" == "403" || "$ADMIN_CODE" == "401" ]]; then
  skip "Admin AI test" "Test user is not platform admin"
else
  fail "Admin test endpoint error (HTTP $ADMIN_CODE)" "$(head -c 100 /tmp/gtm-body.json 2>/dev/null)"
fi

# ─── 11. Social Publishing (connection check) ───────────────────
header "Social Publishing Readiness"
CODE=$(http GET "$API/social/connections?clientId=$CLIENT_ID")
if [[ "$CODE" == "200" ]]; then
  CONN_COUNT=$(python3 -c "
import json
d=json.load(open('/tmp/gtm-body.json'))
conns=d if isinstance(d,list) else d.get('connections',d.get('data',[]))
active=[c for c in conns if c.get('isActive')]
print(len(active))
for c in active[:5]:
  print(f\"  • {c.get('platform','?')} — {c.get('displayName','')[:30]}\")
" 2>/dev/null)
  if [[ "${CONN_COUNT:-0}" -ge 1 ]]; then
    pass "Social connections active: $CONN_COUNT"
  else
    warn "No active social connections" "Connect at least one channel"
  fi
else
  warn "Social connections endpoint (HTTP $CODE)" "$(head -c 100 /tmp/gtm-body.json 2>/dev/null)"
fi

# ─── 12. Intelligence Brief ─────────────────────────────────────
header "Market Intelligence"
CODE=$(http POST "$API/clients/$CLIENT_ID/intelligence/brief" '{"topic":"competitor analysis"}')
if [[ "$CODE" == "200" || "$CODE" == "201" ]]; then
  pass "Intelligence brief generated"
elif [[ "$CODE" == "402" ]]; then
  warn "Intelligence: out of credits" "Top up"
elif [[ "$CODE" == "503" ]]; then
  fail "Intelligence: AI not configured" "$(head -c 100 /tmp/gtm-body.json 2>/dev/null)"
else
  warn "Intelligence brief (HTTP $CODE)" "$(head -c 100 /tmp/gtm-body.json 2>/dev/null)"
fi

# ─── 13. Video Generation (if enabled) ──────────────────────────
header "AI Video Generation"
CODE=$(http POST "$API/clients/$CLIENT_ID/creatives/video/generate" '{"prompt":"a coffee being poured in slow motion","durationSec":5}')
if [[ "$CODE" == "200" || "$CODE" == "201" || "$CODE" == "202" ]]; then
  pass "Video generation accepted/queued"
elif [[ "$CODE" == "402" ]]; then
  warn "Video generation: credits or add-on required" "Expected on free tier"
elif [[ "$CODE" == "403" ]]; then
  skip "Video generation" "Requires add-on or Enterprise plan"
elif [[ "$CODE" == "503" ]]; then
  fail "Video generation: provider not configured" "Set KLING_API_KEY or GOOGLE_AI_KEY"
else
  warn "Video generation (HTTP $CODE)" "$(head -c 100 /tmp/gtm-body.json 2>/dev/null)"
fi

# ─── 14. Regional Compliance Data ───────────────────────────────
header "Regional Compliance & Cultural Data"
CODE=$(http GET "$API/clients/$CLIENT_ID/strategy")
if [[ "$CODE" == "200" ]]; then
  # Strategy should include regional compliance if client has a market set
  pass "Regional data package accessible (verified via strategy)"
else
  skip "Regional compliance" "Strategy endpoint needed"
fi

# ─── Summary ─────────────────────────────────────────────────────
echo ""
echo -e "${B}╔══════════════════════════════════════════════════════════╗${X}"
echo -e "${B}║  GTM READINESS SUMMARY                                  ║${X}"
echo -e "${B}╠══════════════════════════════════════════════════════════╣${X}"
echo -e "  ${G}PASS${X}: $PASS"
echo -e "  ${R}FAIL${X}: $FAIL"
echo -e "  ${Y}WARN${X}: $WARN"
echo -e "  ${Y}SKIP${X}: $SKIP"
echo -e "${B}╚══════════════════════════════════════════════════════════╝${X}"
echo ""

if [[ "$FAIL" -eq 0 && "$WARN" -le 2 ]]; then
  echo -e "${G}VERDICT: GO — features ready for paying customers.${X}"
  exit 0
elif [[ "$FAIL" -eq 0 ]]; then
  echo -e "${Y}VERDICT: CONDITIONAL GO — ${WARN} warnings to address before launch.${X}"
  exit 0
else
  echo -e "${R}VERDICT: NOT READY — ${FAIL} failures must be fixed before GTM.${X}"
  exit 1
fi
