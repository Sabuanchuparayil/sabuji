#!/usr/bin/env bash
# Optional Pulse footprint freshness knobs on Railway → clients-service.
# Code always uses cache: no-store for Google/News/YouTube/Wikipedia fetches; these vars tune APIs.
#
# Prerequisites: railway login && railway link (repo root)
#
# Usage:
#   ./scripts/railway-footprint-freshness.sh
#
# Or override defaults:
#   GOOGLE_CSE_FILTER=0 NEWS_API_FROM_DAYS=7 ./scripts/railway-footprint-freshness.sh
#
# One-off without this script:
#   railway variable set -s clients-service 'GOOGLE_CSE_FILTER=0'
#   railway variable set -s clients-service 'NEWS_API_FROM_DAYS=14'   # or 0 to omit from=

set -e
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR/.."

STATUS_JSON=$(railway status --json 2>/dev/null) || true
if [[ -z "$STATUS_JSON" ]]; then
  echo "Error: Run 'railway link' first."
  exit 1
fi

FILTER="${GOOGLE_CSE_FILTER:-0}"
FROM_DAYS="${NEWS_API_FROM_DAYS:-14}"

echo "Setting clients-service footprint freshness variables..."
echo "  GOOGLE_CSE_FILTER=$FILTER  (Google CSE duplicate filter: 0=off)"
echo "  NEWS_API_FROM_DAYS=$FROM_DAYS  (NewsAPI: unset default 14 in app; 0=omit from; else 1–30 days)"
echo ""

railway variable set -s clients-service "GOOGLE_CSE_FILTER=$FILTER"
railway variable set -s clients-service "NEWS_API_FROM_DAYS=$FROM_DAYS"

echo ""
echo "Done. Redeploy clients-service if variables do not hot-reload."
echo "Note: Programmable Search Engine must still be created in Google’s UI; CLI cannot create the CSE itself."
