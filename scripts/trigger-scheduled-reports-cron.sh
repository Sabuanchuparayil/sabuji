#!/usr/bin/env bash
# Trigger clients-service scheduled report emails (run daily via Railway Cron, GitHub Actions, etc.).
# Requires: CLIENTS_SERVICE_URL, INTERNAL_SERVICE_TOKEN
set -euo pipefail
: "${CLIENTS_SERVICE_URL:?Set CLIENTS_SERVICE_URL (e.g. https://clients-service…)}"
: "${INTERNAL_SERVICE_TOKEN:?Set INTERNAL_SERVICE_TOKEN (same as other internal calls)}"
BASE="${CLIENTS_SERVICE_URL%/}"
curl -sS -X POST "${BASE}/internal/cron/scheduled-reports" \
  -H "x-internal-token: ${INTERNAL_SERVICE_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{}'
echo
