#!/usr/bin/env bash
# Enqueue daily AI trend refreshes (Trend Intelligence feature). Run once per day via cron.
set -euo pipefail
: "${CLIENTS_SERVICE_URL:?Set CLIENTS_SERVICE_URL}"
: "${INTERNAL_SERVICE_TOKEN:?Set INTERNAL_SERVICE_TOKEN}"
BASE="${CLIENTS_SERVICE_URL%/}"
curl -sS -X POST "${BASE}/internal/cron/trend-refresh" \
  -H "x-internal-token: ${INTERNAL_SERVICE_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{}'
echo
