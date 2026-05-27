#!/usr/bin/env bash
# Set API keys and optional env vars for all Sabuji services via Railway CLI.
#
# Prerequisites: railway login, railway link (from repo root).
#
# Usage:
#   Export your API keys, then run:
#     export CLAUDE_API_KEY="sk-ant-..."
#     export PLUNK_API_KEY="sk_..."
#     ./scripts/railway-set-api-keys.sh
#
#   Or inline (keys not stored in shell history if you avoid leading space):
#     CLAUDE_API_KEY="sk-ant-..." PLUNK_API_KEY="sk_..." ./scripts/railway-set-api-keys.sh
#
# Optional (for full functionality):
#   PLUNK_API_KEY (Plunk SECRET key, sk_…), EMAIL_FROM, NOTIFY_EMAIL_FROM, BASE_URL
#   META_APP_ID, META_APP_SECRET, META_WEBHOOK_VERIFY_TOKEN
#   TWITTER_CLIENT_ID, TWITTER_CONSUMER_SECRET
#   LINKEDIN_CLIENT_ID, LINKEDIN_CLIENT_SECRET
#   TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET
#   YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET (or GOOGLE_*)
#   OPENAI_API_KEY (clients-service, for creatives)
#   GOOGLE_AI_KEY or GEMINI_API_KEY (clients-service, if using Google AI provider)
#   Stripe billing (required for credit packs / subscriptions on bff):
#     STRIPE_SECRET_KEY (sk_live_... or sk_test_...)
#     STRIPE_PUBLISHABLE_KEY (pk_...)
#     STRIPE_WEBHOOK_SECRET (whsec_... — for /api/billing/webhook credit delivery)
#   Pulse “online footprint” on clients-service (optional; configure any subset):
#     SERPER_API_KEY (Serper.dev — web search in Pulse footprint)
#     NEWS_API_KEY (newsapi.org)
#     NEWS_API_FROM_DAYS=14 (optional — /everything “from” window: unset=14, 0=omit from, else 1–30)
#     YOUTUBE_DATA_API_KEY (YouTube Data API v3 — not the same as OAuth client secrets)
#
# Database and service URLs (AUTH_DATABASE_URL, etc.) must be set in Railway
# dashboard or via railway-set-variables.sh with BFF_URL, AUTH_URL, etc.

set -e
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR/.."

STATUS_JSON=$(railway status --json 2>/dev/null) || true
if [[ -z "$STATUS_JSON" ]]; then
  echo "Error: Run 'railway link' first to link this directory to your Railway project."
  exit 1
fi

set_var() {
  local svc="$1"
  local key="$2"
  local val="$3"
  if [[ -n "$val" ]]; then
    if railway variable set -s "$svc" "$key=$val" 2>/dev/null; then
      echo "  OK $svc: $key"
    else
      echo "  FAIL $svc: $key (service may not exist)"
    fi
  fi
}

echo "Configuring API keys and optional variables for Railway services..."
echo ""

# --- Anthropic (AI: discovery, content, brand voice, etc.) ---
# After setting env keys, a platform admin should still map tasks to models in
# Admin → API & Platform → "LLM providers & task routing" → AI Action Assignments
# (or rely on a single key + platform-service defaults, depending on deployment).
if [[ -n "$CLAUDE_API_KEY" ]]; then
  set_var "clients-service" "CLAUDE_API_KEY" "$CLAUDE_API_KEY"
  set_var "social-service"  "CLAUDE_API_KEY" "$CLAUDE_API_KEY"
  set_var "intelligence-service" "CLAUDE_API_KEY" "$CLAUDE_API_KEY"
else
  echo "  Skip: CLAUDE_API_KEY not set (AI features will return 503 until set)"
fi

# --- Plunk (email) ---
# Replaces Resend. Use a Plunk SECRET API key (sk_…). Admin panel can also store it.
if [[ -n "$PLUNK_API_KEY" ]]; then
  set_var "auth-service"      "PLUNK_API_KEY" "$PLUNK_API_KEY"
  set_var "platform-service"  "PLUNK_API_KEY" "$PLUNK_API_KEY"
  set_var "clients-service"   "PLUNK_API_KEY" "$PLUNK_API_KEY"
  set_var "social-service"    "PLUNK_API_KEY" "$PLUNK_API_KEY"
  if [[ -n "$EMAIL_FROM" ]]; then
    set_var "auth-service"     "EMAIL_FROM" "$EMAIL_FROM"
    set_var "platform-service" "EMAIL_FROM" "$EMAIL_FROM"
    set_var "clients-service"  "EMAIL_FROM" "$EMAIL_FROM"
  fi
  if [[ -n "$NOTIFY_EMAIL_FROM" ]]; then
    set_var "social-service" "NOTIFY_EMAIL_FROM" "$NOTIFY_EMAIL_FROM"
  fi
elif [[ -n "$RESEND_API_KEY" ]]; then
  echo "  Warning: RESEND_API_KEY is set but Plunk replaced Resend — set PLUNK_API_KEY (sk_…) and re-run."
else
  echo "  Skip: PLUNK_API_KEY not set (password reset and invite emails disabled)"
fi

# --- OpenAI (optional: creatives in clients-service) ---
if [[ -n "$OPENAI_API_KEY" ]]; then
  set_var "clients-service" "OPENAI_API_KEY" "$OPENAI_API_KEY"
  set_var "intelligence-service" "OPENAI_API_KEY" "$OPENAI_API_KEY"
fi

# --- Google AI (optional: clients-service when AI_PROVIDER=google) ---
if [[ -n "$GOOGLE_AI_KEY" ]]; then
  set_var "clients-service" "GOOGLE_AI_KEY" "$GOOGLE_AI_KEY"
  set_var "intelligence-service" "GOOGLE_AI_KEY" "$GOOGLE_AI_KEY"
fi
if [[ -n "$GEMINI_API_KEY" ]]; then
  set_var "clients-service" "GEMINI_API_KEY" "$GEMINI_API_KEY"
  set_var "intelligence-service" "GEMINI_API_KEY" "$GEMINI_API_KEY"
fi

# --- Stripe billing (bff + platform-service env fallback for admin resolveSetting) ---
if [[ -n "$STRIPE_SECRET_KEY" ]]; then
  set_var "bff" "STRIPE_SECRET_KEY" "$STRIPE_SECRET_KEY"
  set_var "platform-service" "STRIPE_SECRET_KEY" "$STRIPE_SECRET_KEY"
else
  echo "  Skip: STRIPE_SECRET_KEY not set (credit pack checkout returns 503 until set)"
fi
if [[ -n "$STRIPE_PUBLISHABLE_KEY" ]]; then
  set_var "bff" "STRIPE_PUBLISHABLE_KEY" "$STRIPE_PUBLISHABLE_KEY"
  set_var "platform-service" "STRIPE_PUBLISHABLE_KEY" "$STRIPE_PUBLISHABLE_KEY"
fi
if [[ -n "$STRIPE_WEBHOOK_SECRET" ]]; then
  set_var "bff" "STRIPE_WEBHOOK_SECRET" "$STRIPE_WEBHOOK_SECRET"
  set_var "platform-service" "STRIPE_WEBHOOK_SECRET" "$STRIPE_WEBHOOK_SECRET"
fi

# --- Pulse online footprint (optional: clients-service only; not stored in Admin UI) ---
if [[ -n "$SERPER_API_KEY" ]]; then
  set_var "clients-service" "SERPER_API_KEY" "$SERPER_API_KEY"
fi
if [[ -n "$NEWS_API_KEY" ]]; then
  set_var "clients-service" "NEWS_API_KEY" "$NEWS_API_KEY"
fi
if [[ -n "$YOUTUBE_DATA_API_KEY" ]]; then
  set_var "clients-service" "YOUTUBE_DATA_API_KEY" "$YOUTUBE_DATA_API_KEY"
fi
if [[ -n "$NEWS_API_FROM_DAYS" ]]; then
  set_var "clients-service" "NEWS_API_FROM_DAYS" "$NEWS_API_FROM_DAYS"
fi

# --- Base URL (for emails and OAuth callbacks) ---
if [[ -n "$BASE_URL" ]]; then
  set_var "auth-service"      "BASE_URL" "$BASE_URL"
  set_var "platform-service"  "BASE_URL" "$BASE_URL"
  set_var "clients-service"   "BASE_URL" "$BASE_URL"
  set_var "social-service"    "BASE_URL" "$BASE_URL"
fi

# --- Meta (Facebook / Instagram) ---
if [[ -n "$META_APP_ID" ]]; then
  set_var "social-service" "META_APP_ID" "$META_APP_ID"
fi
if [[ -n "$META_APP_SECRET" ]]; then
  set_var "social-service" "META_APP_SECRET" "$META_APP_SECRET"
fi
if [[ -n "$META_WEBHOOK_VERIFY_TOKEN" ]]; then
  set_var "social-service" "META_WEBHOOK_VERIFY_TOKEN" "$META_WEBHOOK_VERIFY_TOKEN"
fi

# --- Twitter ---
if [[ -n "$TWITTER_CLIENT_ID" ]]; then
  set_var "social-service" "TWITTER_CLIENT_ID" "$TWITTER_CLIENT_ID"
fi
if [[ -n "$TWITTER_CLIENT_SECRET" ]]; then
  set_var "social-service" "TWITTER_CLIENT_SECRET" "$TWITTER_CLIENT_SECRET"
fi
if [[ -n "$TWITTER_CONSUMER_SECRET" ]]; then
  set_var "social-service" "TWITTER_CONSUMER_SECRET" "$TWITTER_CONSUMER_SECRET"
fi

# --- LinkedIn ---
if [[ -n "$LINKEDIN_CLIENT_ID" ]]; then
  set_var "social-service" "LINKEDIN_CLIENT_ID" "$LINKEDIN_CLIENT_ID"
fi
if [[ -n "$LINKEDIN_CLIENT_SECRET" ]]; then
  set_var "social-service" "LINKEDIN_CLIENT_SECRET" "$LINKEDIN_CLIENT_SECRET"
fi

# --- TikTok ---
if [[ -n "$TIKTOK_CLIENT_KEY" ]]; then
  set_var "social-service" "TIKTOK_CLIENT_KEY" "$TIKTOK_CLIENT_KEY"
fi
if [[ -n "$TIKTOK_CLIENT_SECRET" ]]; then
  set_var "social-service" "TIKTOK_CLIENT_SECRET" "$TIKTOK_CLIENT_SECRET"
fi

# --- YouTube / Google ---
if [[ -n "$YOUTUBE_CLIENT_ID" ]]; then
  set_var "social-service" "YOUTUBE_CLIENT_ID" "$YOUTUBE_CLIENT_ID"
fi
if [[ -n "$YOUTUBE_CLIENT_SECRET" ]]; then
  set_var "social-service" "YOUTUBE_CLIENT_SECRET" "$YOUTUBE_CLIENT_SECRET"
fi
if [[ -n "$GOOGLE_CLIENT_ID" ]]; then
  set_var "social-service" "GOOGLE_CLIENT_ID" "$GOOGLE_CLIENT_ID"
fi
if [[ -n "$GOOGLE_CLIENT_SECRET" ]]; then
  set_var "social-service" "GOOGLE_CLIENT_SECRET" "$GOOGLE_CLIENT_SECRET"
fi

echo ""
echo "Done. Verify with: railway variable list -s <service>"
echo "Required for AI: CLAUDE_API_KEY on clients-service (and optionally social-service)."
echo "Optional: PLUNK_API_KEY, STRIPE_SECRET_KEY, STRIPE_PUBLISHABLE_KEY, STRIPE_WEBHOOK_SECRET, OPENAI_API_KEY, footprint keys (SERPER_API_KEY, NEWS_API_KEY, YOUTUBE_DATA_API_KEY, NEWS_API_FROM_DAYS), and social OAuth keys as above."
