#!/usr/bin/env bash
# Refresh paid-ad metrics for campaigns already launched. Run about every 6 hours.
set -euo pipefail
: "${CLIENTS_SERVICE_URL:?Set CLIENTS_SERVICE_URL}"
: "${INTERNAL_SERVICE_TOKEN:?Set INTERNAL_SERVICE_TOKEN}"
BASE="${CLIENTS_SERVICE_URL%/}"
curl -sS -X POST "${BASE}/internal/cron/ad-sync" \
  -H "x-internal-token: ${INTERNAL_SERVICE_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{}'
echo
